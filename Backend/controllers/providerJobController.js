const db = require("../config/db");
const { notify, logEvent } = require("../helpers/activity");

// ------------------------------------------------------------------
// Provider "My Jobs": the requests this provider accepted.
// After accepting, the provider can see the customer's name, phone and full address.
// ------------------------------------------------------------------

let serverError = (res, error) => {
    console.log(error);
    if (error.code === "ER_BAD_FIELD_ERROR" || error.code === "ER_NO_SUCH_TABLE") {
        return res.status(500).json({ message: "Database is out of date: " + error.sqlMessage + ". Run the files in database/migrations." });
    }
    res.status(500).json({ message: "Something went wrong on the server" });
};
let toId = (value) => {
    let number = Number(value);
    return Number.isInteger(number) && number > 0 ? number : null;
};
let hhmm = (value) => String(value).padStart(8, "0").slice(0, 5);

let findProviderId = async (userId) => {
    let [rows] = await db.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [userId]);
    return rows.length > 0 ? rows[0].provider_id : null;
};

// GET /api/provider/jobs
// Shows: accepted requests (waiting for a quotation), quoted requests (waiting for the customer)
// and bookings that are not finished yet. One row per request; booking columns are empty before booking.
const getMyJobs = async (req, res) => {
    try {
        let providerId = await findProviderId(req.user.userId);
        if (providerId === null) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let [rows] = await db.query(
            `SELECT r.request_id AS id, r.ticket_no AS ticketNo, r.status, r.priority,
                    r.problem_description AS problemDescription,
                    r.preferred_date AS preferredDate, r.preferred_start_time AS startTime, r.preferred_end_time AS endTime,
                    r.contact_phone AS contactPhone, r.house_number AS houseNumber, r.street, r.landmark,
                    r.accepted_at AS acceptedAt,
                    s.name AS serviceName, c.name AS categoryName, a.area_name AS areaName, a.city,
                    cu.full_name AS customerName,
                    q.amount AS quoteAmount, q.note AS quoteNote, q.status AS quoteStatus,
                    b.booking_id AS bookingId, b.booking_no AS bookingNo, b.status AS bookingStatus,
                    b.scheduled_date AS scheduledDate, b.agreed_amount AS agreedAmount,
                    b.arrived_at AS arrivedAt, b.arrival_confirmed_at AS arrivalConfirmedAt,
                    b.started_at AS startedAt, b.completed_at AS completedAt, b.work_performed AS workPerformed
             FROM service_requests r
             JOIN services s ON s.service_id = r.service_id
             JOIN service_categories c ON c.category_id = s.category_id
             JOIN service_areas a ON a.area_id = r.area_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             LEFT JOIN quotations q ON q.request_id = r.request_id AND q.provider_id = r.assigned_provider_id
                                   AND q.status IN ('SUBMITTED', 'ACCEPTED')
             LEFT JOIN bookings b ON b.request_id = r.request_id
             WHERE r.assigned_provider_id = ?
               AND (r.status IN ('ACCEPTED', 'QUOTE_SUBMITTED')
                    OR (r.status = 'BOOKED' AND b.status IN ('BOOKED', 'ARRIVED', 'IN_PROGRESS', 'SERVICE_COMPLETED', 'PAYMENT_PENDING')))
             ORDER BY r.preferred_date, r.preferred_start_time`,
            [providerId]
        );
        // mysql2 gives DECIMAL as text ("1500.00"), so amounts are turned into numbers here
        res.json(rows.map((row) => ({
            ...row,
            startTime: hhmm(row.startTime),
            endTime: hhmm(row.endTime),
            quoteAmount: row.quoteAmount === null ? null : Number(row.quoteAmount),
            agreedAmount: row.agreedAmount === null ? null : Number(row.agreedAmount)
        })));
    } catch (error) {
        serverError(res, error);
    }
};

// POST /api/provider/jobs/:id/quotation   body: { amount: 1500, note: "Inspection and gas refill. Spare parts not included." }
// Only for a request this provider accepted (status ACCEPTED). The request becomes QUOTE_SUBMITTED.
const submitQuotation = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid request id" });
    }
    let amount = Number(req.body.amount);
    // DECIMAL(10,2): at most 8 digits before the point and 2 after
    if (!Number.isFinite(amount) || amount < 100 || amount > 1000000) {
        return res.status(400).json({ message: "Amount must be between Rs. 100 and Rs. 10,00,000" });
    }
    if (Math.round(amount * 100) !== amount * 100) {
        return res.status(400).json({ message: "Amount can have at most 2 decimal places" });
    }
    let note = typeof req.body.note === "string" ? req.body.note.trim() : "";
    if (note.length < 10 || note.length > 500) {
        return res.status(400).json({ message: "Please write what the price includes (10 to 500 characters)" });
    }

    let connection = await db.getConnection();
    try {
        let [providerRows] = await connection.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [req.user.userId]);
        if (providerRows.length === 0) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let providerId = providerRows[0].provider_id;

        await connection.beginTransaction();
        // the status check is inside the UPDATE, so a quotation can only be sent once
        let [result] = await connection.query(
            "UPDATE service_requests SET status = 'QUOTE_SUBMITTED' WHERE request_id = ? AND assigned_provider_id = ? AND status = 'ACCEPTED'",
            [id, providerId]
        );
        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ message: "You can only send a quotation for a request you accepted and have not quoted yet" });
        }
        await connection.query("INSERT INTO quotations (request_id, provider_id, amount, note) VALUES (?, ?, ?, ?)", [id, providerId, amount, note]);
        await logEvent(connection, { requestId: id, actorUserId: req.user.userId, type: "QUOTATION_SUBMITTED", oldStatus: "ACCEPTED", newStatus: "QUOTE_SUBMITTED", note: "Rs. " + amount });

        let [infoRows] = await connection.query(
            "SELECT r.ticket_no, cp.user_id FROM service_requests r JOIN customer_profiles cp ON cp.customer_id = r.customer_id WHERE r.request_id = ?",
            [id]
        );
        await notify(connection, infoRows[0].user_id, "Quotation received",
            "You received a quotation of Rs. " + amount + " for " + infoRows[0].ticket_no + ". Please accept or reject it.", id);
        await connection.commit();

        res.status(201).json({ message: "Quotation of Rs. " + amount + " sent to the customer" });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

// POST /api/provider/jobs/:id/withdraw   body: { reason }
// The provider gives an accepted request back (only before sending a quotation).
// It becomes OPEN again for other providers, and this provider will not see it again.
const withdrawJob = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid request id" });
    }
    let reason = typeof req.body.reason === "string" && req.body.reason.trim() !== "" ? req.body.reason.trim() : null;

    let connection = await db.getConnection();
    try {
        let [providerRows] = await connection.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [req.user.userId]);
        if (providerRows.length === 0) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let providerId = providerRows[0].provider_id;

        await connection.beginTransaction();
        let [result] = await connection.query(
            `UPDATE service_requests SET status = 'OPEN', assigned_provider_id = NULL, accepted_at = NULL
             WHERE request_id = ? AND assigned_provider_id = ? AND status = 'ACCEPTED'`,
            [id, providerId]
        );
        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ message: "You can only withdraw a request you accepted and have not quoted yet" });
        }
        await connection.query("INSERT INTO request_exclusions (request_id, provider_id, reason) VALUES (?, ?, 'WITHDREW')", [id, providerId]);
        await logEvent(connection, { requestId: id, actorUserId: req.user.userId, type: "PROVIDER_WITHDREW", oldStatus: "ACCEPTED", newStatus: "OPEN", note: reason });

        let [infoRows] = await connection.query(
            "SELECT r.ticket_no, cp.user_id FROM service_requests r JOIN customer_profiles cp ON cp.customer_id = r.customer_id WHERE r.request_id = ?",
            [id]
        );
        await notify(connection, infoRows[0].user_id, "Provider withdrew",
            "The provider could not take " + infoRows[0].ticket_no + ". It is open again for other providers.", id);
        await connection.commit();

        res.json({ message: "You withdrew from this request. It is open again for other providers." });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

module.exports = { getMyJobs, withdrawJob, submitQuotation };
