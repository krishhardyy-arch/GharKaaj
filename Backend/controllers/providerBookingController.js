const db = require("../config/db");
const { notify, logEvent } = require("../helpers/activity");

// ------------------------------------------------------------------
// Provider actions on a booking: arrive and start (and later: complete).
// Every change uses "UPDATE ... WHERE status = <expected status>", so a step
// can never be skipped or done twice, even with a double click.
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

// finds a booking only if it belongs to the logged in provider (provider of the booking = provider of its quotation)
let findMyBooking = async (connection, bookingId, userId) => {
    let [rows] = await connection.query(
        `SELECT b.booking_id, b.booking_no, b.status, b.request_id, b.agreed_amount, b.arrival_confirmed_at,
                cp.user_id AS customerUserId
         FROM bookings b
         JOIN quotations q ON q.quotation_id = b.quotation_id
         JOIN provider_profiles p ON p.provider_id = q.provider_id
         JOIN service_requests r ON r.request_id = b.request_id
         JOIN customer_profiles cp ON cp.customer_id = r.customer_id
         WHERE b.booking_id = ? AND p.user_id = ?`,
        [bookingId, userId]
    );
    return rows.length > 0 ? rows[0] : null;
};

// PATCH /api/provider/bookings/:id/arrive   ("I've Arrived")
const arrive = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    try {
        let booking = await findMyBooking(db, id, req.user.userId);
        if (booking === null) {
            return res.status(404).json({ message: "Booking not found" });
        }
        let [result] = await db.query(
            "UPDATE bookings SET status = 'ARRIVED', arrived_at = CURRENT_TIMESTAMP WHERE booking_id = ? AND status = 'BOOKED'",
            [id]
        );
        if (result.affectedRows === 0) {
            return res.status(409).json({ message: "You can report arrival only for a booked job (current status " + booking.status + ")" });
        }
        await logEvent(db, { requestId: booking.request_id, bookingId: id, actorUserId: req.user.userId, type: "PROVIDER_ARRIVED", oldStatus: "BOOKED", newStatus: "ARRIVED" });
        await notify(db, booking.customerUserId, "Provider has arrived",
            "Your provider has arrived for " + booking.booking_no + ". Please confirm the arrival in My Bookings.", booking.request_id, id);
        res.json({ message: "Arrival reported. Ask the customer to press Confirm Arrival." });
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/provider/bookings/:id/start   (only after the customer confirmed the arrival)
const startService = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    try {
        let booking = await findMyBooking(db, id, req.user.userId);
        if (booking === null) {
            return res.status(404).json({ message: "Booking not found" });
        }
        let [result] = await db.query(
            `UPDATE bookings SET status = 'IN_PROGRESS', started_at = CURRENT_TIMESTAMP
             WHERE booking_id = ? AND status = 'ARRIVED' AND arrival_confirmed_at IS NOT NULL`,
            [id]
        );
        if (result.affectedRows === 0) {
            if (booking.status === "ARRIVED") {
                return res.status(409).json({ message: "The customer has not confirmed your arrival yet" });
            }
            return res.status(409).json({ message: "The service can be started only after arrival (current status " + booking.status + ")" });
        }
        await logEvent(db, { requestId: booking.request_id, bookingId: id, actorUserId: req.user.userId, type: "SERVICE_STARTED", oldStatus: "ARRIVED", newStatus: "IN_PROGRESS" });
        await notify(db, booking.customerUserId, "Service started", "The work on " + booking.booking_no + " has started.", booking.request_id, id);
        res.json({ message: "Service started. Status is now IN PROGRESS." });
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/provider/bookings/:id/complete
// body: { workPerformed: "...", materialsUsed: "...", completionNotes: "..." }
// IN_PROGRESS -> PAYMENT_PENDING. A payment row (PENDING, agreed amount) is created in the same transaction.
// Payment is asked only now, after the work is done, never when the provider arrives.
const completeService = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    let text = (value) => (typeof value === "string" ? value.trim() : "");
    let workPerformed = text(req.body.workPerformed);
    let materialsUsed = text(req.body.materialsUsed);
    let completionNotes = text(req.body.completionNotes);
    if (workPerformed.length < 10 || workPerformed.length > 2000) {
        return res.status(400).json({ message: "Please describe the work you did (10 to 2000 characters)" });
    }
    if (materialsUsed.length > 500 || completionNotes.length > 500) {
        return res.status(400).json({ message: "Materials and notes must be 500 characters or less" });
    }

    let connection = await db.getConnection();
    try {
        let booking = await findMyBooking(connection, id, req.user.userId);
        if (booking === null) {
            return res.status(404).json({ message: "Booking not found" });
        }
        await connection.beginTransaction();
        let [result] = await connection.query(
            `UPDATE bookings
             SET status = 'PAYMENT_PENDING', completed_at = CURRENT_TIMESTAMP,
                 work_performed = ?, materials_used = ?, completion_notes = ?
             WHERE booking_id = ? AND status = 'IN_PROGRESS'`,
            [workPerformed, materialsUsed || null, completionNotes || null, id]
        );
        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ message: "Only a service in progress can be completed (current status " + booking.status + ")" });
        }
        let amount = Number(booking.agreed_amount);
        await connection.query("INSERT INTO payments (booking_id, amount, status) VALUES (?, ?, 'PENDING')", [id, amount]);
        await logEvent(connection, { requestId: booking.request_id, bookingId: id, actorUserId: req.user.userId, type: "SERVICE_COMPLETED", oldStatus: "IN_PROGRESS", newStatus: "PAYMENT_PENDING", note: "Payment requested: Rs. " + amount });
        await notify(connection, booking.customerUserId, "Service completed - please pay",
            "The work on " + booking.booking_no + " is completed. Please pay Rs. " + amount + " in My Bookings.", booking.request_id, id);
        await connection.commit();
        res.json({ message: "Service completed. A payment request of Rs. " + amount + " was sent to the customer." });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

module.exports = { arrive, startService, completeService, findMyBooking, serverError, toId };
