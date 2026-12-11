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
                    cu.full_name AS customerName
             FROM service_requests r
             JOIN services s ON s.service_id = r.service_id
             JOIN service_categories c ON c.category_id = s.category_id
             JOIN service_areas a ON a.area_id = r.area_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             WHERE r.assigned_provider_id = ? AND r.status IN ('ACCEPTED', 'QUOTE_SUBMITTED')
             ORDER BY r.preferred_date, r.preferred_start_time`,
            [providerId]
        );
        res.json(rows.map((row) => ({ ...row, startTime: hhmm(row.startTime), endTime: hhmm(row.endTime) })));
    } catch (error) {
        serverError(res, error);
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

module.exports = { getMyJobs, withdrawJob };
