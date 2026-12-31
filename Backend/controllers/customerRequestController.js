const db = require("../config/db");
const { notify, logEvent } = require("../helpers/activity");
const { ratingSelect, toRating } = require("../helpers/rating");

// ------------------------------------------------------------------
// Customer service requests (the "ticket"), wireframe 1.
// A customer creates a request, sees the list of own requests and can cancel
// a request while it is not booked yet.
// Status at the start is OPEN. Later steps (accept, quote, book) come in the next modules.
// ------------------------------------------------------------------

let isText = (value) => typeof value === "string" && value.trim() !== "";
let serverError = (res, error) => {
    console.log(error);
    // unknown column / missing table = the MySQL database is older than the code
    if (error.code === "ER_BAD_FIELD_ERROR" || error.code === "ER_NO_SUCH_TABLE") {
        return res.status(500).json({ message: "Database is out of date: " + error.sqlMessage + ". Run the files in database/migrations." });
    }
    res.status(500).json({ message: "Something went wrong on the server" });
};
let toId = (value) => {
    let number = Number(value);
    return Number.isInteger(number) && number > 0 ? number : null;
};
// "14:30" -> "14:30", wrong value -> null
let toTime = (value) => {
    if (typeof value !== "string") {
        return null;
    }
    let match = value.match(/^([01]\d|2[0-3]):([0-5]\d)(:00)?$/);
    return match ? match[1] + ":" + match[2] : null;
};
// today's date as "2026-12-04" in the server's local time
let todayText = () => {
    let now = new Date();
    let month = String(now.getMonth() + 1).padStart(2, "0");
    let day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
};
// adds days to "2026-12-04" and gives back the same format
let addDays = (dateText, days) => {
    let [y, m, d] = dateText.split("-").map(Number);
    let date = new Date(y, m - 1, d + days);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
};

// statuses in which the customer may still cancel (before a booking exists)
const CANCELLABLE = ["OPEN", "ACCEPTED", "QUOTE_SUBMITTED"];

// the customer_profiles row of the logged in user
let findCustomerId = async (userId) => {
    let [rows] = await db.query("SELECT customer_id FROM customer_profiles WHERE user_id = ?", [userId]);
    return rows.length > 0 ? rows[0].customer_id : null;
};

// one query used by the list and the details, so both show the same fields
const REQUEST_SELECT = `
    SELECT r.request_id AS id, r.ticket_no AS ticketNo, r.status, r.priority,
           r.problem_description AS problemDescription,
           r.preferred_date AS preferredDate, r.preferred_start_time AS startTime, r.preferred_end_time AS endTime,
           r.contact_phone AS contactPhone, r.house_number AS houseNumber, r.street, r.landmark,
           r.cancel_reason AS cancelReason, r.created_at AS createdAt,
           s.name AS serviceName, c.name AS categoryName, a.area_name AS areaName, a.city,
           pu.full_name AS providerName, pu.phone AS providerPhone,
           q.quotation_id AS quotationId, q.amount AS quoteAmount, q.note AS quoteNote, q.submitted_at AS quoteSubmittedAt,
           b.booking_id AS bookingId, b.booking_no AS bookingNo, b.status AS bookingStatus,
           ${ratingSelect("r.assigned_provider_id")}
    FROM service_requests r
    JOIN customer_profiles cp ON cp.customer_id = r.customer_id
    JOIN services s ON s.service_id = r.service_id
    JOIN service_categories c ON c.category_id = s.category_id
    JOIN service_areas a ON a.area_id = r.area_id
    LEFT JOIN provider_profiles p ON p.provider_id = r.assigned_provider_id
    LEFT JOIN users pu ON pu.user_id = p.user_id
    LEFT JOIN quotations q ON q.request_id = r.request_id AND q.provider_id = r.assigned_provider_id
                          AND q.status IN ('SUBMITTED', 'ACCEPTED')
    LEFT JOIN bookings b ON b.request_id = r.request_id`;

// MySQL gives TIME as "14:00:00", the page only needs "14:00"
// mysql2 gives DECIMAL as text ("1500.00"), so the amount is turned into a number
let cleanRow = (row) => ({
    ...row,
    startTime: String(row.startTime).slice(0, 5),
    endTime: String(row.endTime).slice(0, 5),
    quoteAmount: row.quoteAmount === null || row.quoteAmount === undefined ? null : Number(row.quoteAmount),
    providerAvgRating: toRating(row.providerAvgRating),
    providerReviewCount: Number(row.providerReviewCount || 0)
});

// POST /api/customer/requests
// body: { serviceId, problemDescription, contactPhone, areaId, houseNumber, street, landmark,
//         preferredDate: "2026-12-09", startTime: "14:00", endTime: "16:00", priority: "NORMAL" }
const createRequest = async (req, res) => {
    let { serviceId, problemDescription, contactPhone, areaId, houseNumber, street, landmark,
        preferredDate, startTime, endTime, priority } = req.body;

    // ---- checking every field (the browser also checks, but the backend must never trust the browser) ----
    let service = toId(serviceId);
    let area = toId(areaId);
    if (service === null) {
        return res.status(400).json({ message: "Please choose the service / problem type" });
    }
    if (area === null) {
        return res.status(400).json({ message: "Please choose your area" });
    }
    if (!isText(problemDescription) || problemDescription.trim().length < 20 || problemDescription.trim().length > 500) {
        return res.status(400).json({ message: "Problem description must be between 20 and 500 characters" });
    }
    if (!isText(contactPhone) || !/^\d{10}$/.test(contactPhone.trim())) {
        return res.status(400).json({ message: "Contact number must be exactly 10 digits" });
    }
    if (!isText(houseNumber) || houseNumber.trim().length > 30) {
        return res.status(400).json({ message: "House number is required (30 characters or less)" });
    }
    if (!isText(street) || street.trim().length > 100) {
        return res.status(400).json({ message: "Street is required (100 characters or less)" });
    }
    if (landmark !== undefined && landmark !== null && (typeof landmark !== "string" || landmark.length > 150)) {
        return res.status(400).json({ message: "Landmark must be 150 characters or less" });
    }
    if (typeof preferredDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
        return res.status(400).json({ message: "Please choose the preferred date" });
    }
    // "2026-12-09" text can be compared like this because the format is always the same
    let today = todayText();
    if (preferredDate < today) {
        return res.status(400).json({ message: "Preferred date cannot be in the past" });
    }
    if (preferredDate > addDays(today, 60)) {
        return res.status(400).json({ message: "Preferred date must be within the next 60 days" });
    }
    let start = toTime(startTime);
    let end = toTime(endTime);
    if (start === null || end === null) {
        return res.status(400).json({ message: "Please choose the preferred time (from and to)" });
    }
    if (end <= start) {
        return res.status(400).json({ message: "'Time to' must be after 'Time from'" });
    }
    if (!["NORMAL", "HIGH", "URGENT"].includes(priority)) {
        return res.status(400).json({ message: "Priority must be Normal, High or Urgent" });
    }

    let connection = await db.getConnection();
    try {
        let [customerRows] = await connection.query("SELECT customer_id FROM customer_profiles WHERE user_id = ?", [req.user.userId]);
        if (customerRows.length === 0) {
            return res.status(404).json({ message: "Customer profile not found" });
        }
        let customerId = customerRows[0].customer_id;

        // the service and its category must be active, the area must be active
        let [serviceRows] = await connection.query(
            `SELECT s.name, c.name AS categoryName
             FROM services s JOIN service_categories c ON c.category_id = s.category_id
             WHERE s.service_id = ? AND s.is_active = TRUE AND c.is_active = TRUE`,
            [service]
        );
        if (serviceRows.length === 0) {
            return res.status(400).json({ message: "This service is not available" });
        }
        let [areaRows] = await connection.query("SELECT area_id FROM service_areas WHERE area_id = ? AND is_active = TRUE", [area]);
        if (areaRows.length === 0) {
            return res.status(400).json({ message: "This area is not available" });
        }

        // request row + its ticket number + the first history event are saved together
        await connection.beginTransaction();

        // ticket_no must be unique and not empty, so a temporary value is used first,
        // then it is replaced using the new request_id, for example GK-20261204-0007
        // it must fit in VARCHAR(20): "TMP" + time in base 36 (8 letters) + 4 random letters = 15 characters
        let temporary = "TMP" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        let [result] = await connection.query(
            `INSERT INTO service_requests
               (ticket_no, customer_id, service_id, area_id, contact_phone, house_number, street, landmark,
                problem_description, preferred_date, preferred_start_time, preferred_end_time, priority)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [temporary, customerId, service, area, contactPhone.trim(), houseNumber.trim(), street.trim(),
                isText(landmark) ? landmark.trim() : null, problemDescription.trim(), preferredDate,
                start + ":00", end + ":00", priority]
        );
        let requestId = result.insertId;
        let ticketNo = "GK-" + today.replace(/-/g, "") + "-" + String(requestId).padStart(4, "0");
        await connection.query("UPDATE service_requests SET ticket_no = ? WHERE request_id = ?", [ticketNo, requestId]);

        // audit trail: who did what and when
        await connection.query(
            "INSERT INTO service_events (request_id, actor_user_id, event_type, new_status) VALUES (?, ?, 'REQUEST_CREATED', 'OPEN')",
            [requestId, req.user.userId]
        );
        await connection.commit();

        res.status(201).json({
            message: "Request submitted successfully",
            id: requestId,
            ticketNo: ticketNo,
            status: "OPEN",
            serviceName: serviceRows[0].name,
            categoryName: serviceRows[0].categoryName
        });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

// GET /api/customer/requests   (only the logged in customer's own requests, newest first)
const getMyRequests = async (req, res) => {
    try {
        let [rows] = await db.query(REQUEST_SELECT + " WHERE cp.user_id = ? ORDER BY r.created_at DESC, r.request_id DESC", [req.user.userId]);
        res.json(rows.map(cleanRow));
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/customer/requests/:id   (404 if the request belongs to another customer)
const getMyRequest = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid request id" });
    }
    try {
        let [rows] = await db.query(REQUEST_SELECT + " WHERE r.request_id = ? AND cp.user_id = ?", [id, req.user.userId]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "Request not found" });
        }
        res.json(cleanRow(rows[0]));
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/customer/requests/:id/cancel   body: { reason }
const cancelMyRequest = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid request id" });
    }
    let reason = isText(req.body.reason) ? req.body.reason.trim().slice(0, 255) : "Cancelled by customer";

    try {
        let customerId = await findCustomerId(req.user.userId);
        let [rows] = await db.query("SELECT status FROM service_requests WHERE request_id = ? AND customer_id = ?", [id, customerId]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "Request not found" });
        }
        let oldStatus = rows[0].status;

        // the status check is inside the UPDATE, so even two clicks at the same time cannot cancel a booked request
        let [result] = await db.query(
            `UPDATE service_requests SET status = 'CANCELLED', cancel_reason = ?
             WHERE request_id = ? AND customer_id = ? AND status IN (?)`,
            [reason, id, customerId, CANCELLABLE]
        );
        if (result.affectedRows === 0) {
            return res.status(409).json({ message: "This request can no longer be cancelled (status " + oldStatus + ")" });
        }
        // a quotation that was waiting for the customer is closed too
        await db.query(
            "UPDATE quotations SET status = 'REJECTED', responded_at = CURRENT_TIMESTAMP WHERE request_id = ? AND status = 'SUBMITTED'",
            [id]
        );
        await db.query(
            "INSERT INTO service_events (request_id, actor_user_id, event_type, old_status, new_status, note) VALUES (?, ?, 'REQUEST_CANCELLED', ?, 'CANCELLED', ?)",
            [id, req.user.userId, oldStatus, reason]
        );
        // if a provider had accepted it, tell the provider
        let [providerRows] = await db.query(
            `SELECT p.user_id, r.ticket_no FROM service_requests r
             JOIN provider_profiles p ON p.provider_id = r.assigned_provider_id
             WHERE r.request_id = ?`,
            [id]
        );
        if (providerRows.length > 0) {
            await notify(db, providerRows[0].user_id, "Request cancelled", "The customer cancelled " + providerRows[0].ticket_no + ".", id);
        }
        res.json({ message: "Request cancelled" });
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/customer/requests/:id/quotation
// body: { decision: "ACCEPTED" }  or  { decision: "REJECTED", reason: "Too expensive" }
// ACCEPTED -> quotation ACCEPTED, request BOOKED, a booking is created (all in one transaction)
// REJECTED -> quotation REJECTED, the provider is excluded, the request is OPEN again for other providers
const respondToQuotation = async (req, res) => {
    let id = toId(req.params.id);
    let { decision, reason } = req.body;
    if (id === null) {
        return res.status(400).json({ message: "Invalid request id" });
    }
    if (decision !== "ACCEPTED" && decision !== "REJECTED") {
        return res.status(400).json({ message: "Decision must be ACCEPTED or REJECTED" });
    }
    let note = isText(reason) ? reason.trim().slice(0, 255) : null;

    let connection = await db.getConnection();
    try {
        let [rows] = await connection.query(
            `SELECT r.request_id, r.ticket_no, r.status, r.assigned_provider_id, r.preferred_date, r.preferred_start_time, r.preferred_end_time,
                    q.quotation_id, q.amount, p.user_id AS providerUserId
             FROM service_requests r
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             LEFT JOIN quotations q ON q.request_id = r.request_id AND q.provider_id = r.assigned_provider_id AND q.status = 'SUBMITTED'
             LEFT JOIN provider_profiles p ON p.provider_id = r.assigned_provider_id
             WHERE r.request_id = ? AND cp.user_id = ?`,
            [id, req.user.userId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: "Request not found" });
        }
        let row = rows[0];
        if (row.status !== "QUOTE_SUBMITTED" || row.quotation_id === null) {
            return res.status(409).json({ message: "There is no quotation waiting for your answer" });
        }

        await connection.beginTransaction();
        // the status checks are inside the UPDATEs, so a double click cannot accept twice
        let [quoteResult] = await connection.query(
            "UPDATE quotations SET status = ?, responded_at = CURRENT_TIMESTAMP WHERE quotation_id = ? AND status = 'SUBMITTED'",
            [decision, row.quotation_id]
        );
        if (quoteResult.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ message: "This quotation was already answered" });
        }

        if (decision === "ACCEPTED") {
            await connection.query("UPDATE service_requests SET status = 'BOOKED' WHERE request_id = ? AND status = 'QUOTE_SUBMITTED'", [id]);
            // booking_no must fit VARCHAR(20): temporary value first (15 characters), then BK-YYYYMMDD-NNNN (16 characters)
            let temporary = "TMP" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            let [bookingResult] = await connection.query(
                `INSERT INTO bookings (booking_no, request_id, quotation_id, scheduled_date, scheduled_start_time, scheduled_end_time, agreed_amount)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [temporary, id, row.quotation_id, row.preferred_date, row.preferred_start_time, row.preferred_end_time, Number(row.amount)]
            );
            let bookingId = bookingResult.insertId;
            let bookingNo = "BK-" + todayText().replace(/-/g, "") + "-" + String(bookingId).padStart(4, "0");
            await connection.query("UPDATE bookings SET booking_no = ? WHERE booking_id = ?", [bookingNo, bookingId]);
            await logEvent(connection, { requestId: id, bookingId: bookingId, actorUserId: req.user.userId, type: "QUOTATION_ACCEPTED", oldStatus: "QUOTE_SUBMITTED", newStatus: "BOOKED" });
            await notify(connection, row.providerUserId, "Quotation accepted",
                "The customer accepted your quotation for " + row.ticket_no + ". Booking " + bookingNo + " is confirmed.", id, bookingId);
            await connection.commit();
            return res.json({ message: "Quotation accepted. Your booking " + bookingNo + " is confirmed.", bookingId: bookingId, bookingNo: bookingNo });
        }

        // REJECTED: back to OPEN for other providers, this provider will not see it again
        await connection.query(
            "UPDATE service_requests SET status = 'OPEN', assigned_provider_id = NULL, accepted_at = NULL WHERE request_id = ? AND status = 'QUOTE_SUBMITTED'",
            [id]
        );
        await connection.query("INSERT INTO request_exclusions (request_id, provider_id, reason) VALUES (?, ?, 'QUOTE_REJECTED')", [id, row.assigned_provider_id]);
        await logEvent(connection, { requestId: id, actorUserId: req.user.userId, type: "QUOTATION_REJECTED", oldStatus: "QUOTE_SUBMITTED", newStatus: "OPEN", note: note });
        await notify(connection, row.providerUserId, "Quotation rejected",
            "The customer rejected your quotation for " + row.ticket_no + (note ? ". Reason: " + note : "."), id);
        await connection.commit();
        res.json({ message: "Quotation rejected. Your request is open again for other providers." });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

module.exports = { createRequest, getMyRequests, getMyRequest, cancelMyRequest, respondToQuotation };
