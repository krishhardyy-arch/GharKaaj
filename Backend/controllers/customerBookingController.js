const db = require("../config/db");
const { notify, logEvent } = require("../helpers/activity");
const { ratingSelect, toRating } = require("../helpers/rating");

// ------------------------------------------------------------------
// Customer bookings. A booking is created when the customer accepts a quotation.
// The provider of a booking is found through its quotation (bookings has no provider_id, 3NF).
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

// one query for the list and the details, filtered by the logged in customer
const BOOKING_SELECT = `
    SELECT b.booking_id AS id, b.booking_no AS bookingNo, b.status, b.agreed_amount AS agreedAmount,
           b.scheduled_date AS scheduledDate, b.scheduled_start_time AS startTime, b.scheduled_end_time AS endTime,
           b.arrived_at AS arrivedAt, b.arrival_confirmed_at AS arrivalConfirmedAt, b.started_at AS startedAt,
           b.completed_at AS completedAt, b.work_performed AS workPerformed, b.materials_used AS materialsUsed,
           b.completion_notes AS completionNotes, b.cancel_reason AS cancelReason, b.created_at AS createdAt,
           r.request_id AS requestId, r.ticket_no AS ticketNo, r.problem_description AS problemDescription,
           r.house_number AS houseNumber, r.street, r.landmark,
           s.name AS serviceName, c.name AS categoryName, a.area_name AS areaName, a.city,
           q.note AS quoteNote, p.provider_id AS providerId, pu.full_name AS providerName, pu.phone AS providerPhone,
           pay.payment_id AS paymentId, pay.status AS paymentStatus, pay.amount AS paymentAmount, pay.method AS paymentMethod,
           pay.transaction_ref AS transactionRef, pay.paid_at AS paidAt,
           rv.rating AS reviewRating, rv.comment AS reviewComment, rv.created_at AS reviewedAt,
           ${ratingSelect("p.provider_id")}
    FROM bookings b
    JOIN service_requests r ON r.request_id = b.request_id
    JOIN customer_profiles cp ON cp.customer_id = r.customer_id
    JOIN quotations q ON q.quotation_id = b.quotation_id
    JOIN provider_profiles p ON p.provider_id = q.provider_id
    JOIN users pu ON pu.user_id = p.user_id
    JOIN services s ON s.service_id = r.service_id
    JOIN service_categories c ON c.category_id = s.category_id
    JOIN service_areas a ON a.area_id = r.area_id
    LEFT JOIN payments pay ON pay.booking_id = b.booking_id
    LEFT JOIN reviews rv ON rv.booking_id = b.booking_id`;

// TIME -> "14:00", DECIMAL text -> number
let cleanBooking = (row) => ({
    ...row,
    startTime: hhmm(row.startTime),
    endTime: hhmm(row.endTime),
    agreedAmount: Number(row.agreedAmount),
    paymentAmount: row.paymentAmount === null || row.paymentAmount === undefined ? null : Number(row.paymentAmount),
    providerAvgRating: toRating(row.providerAvgRating),
    providerReviewCount: Number(row.providerReviewCount || 0)
});

// GET /api/customer/bookings
const getMyBookings = async (req, res) => {
    try {
        let [rows] = await db.query(BOOKING_SELECT + " WHERE cp.user_id = ? ORDER BY b.scheduled_date DESC, b.booking_id DESC", [req.user.userId]);
        res.json(rows.map(cleanBooking));
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/customer/bookings/:id
const getMyBooking = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    try {
        let [rows] = await db.query(BOOKING_SELECT + " WHERE b.booking_id = ? AND cp.user_id = ?", [id, req.user.userId]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }
        res.json(cleanBooking(rows[0]));
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/customer/bookings/:id/confirm-arrival   ("Confirm Arrival")
// The provider pressed "I've Arrived"; the customer confirms the provider is really there.
// The status stays ARRIVED, but now the provider is allowed to start the service.
const confirmArrival = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    try {
        let [rows] = await db.query(
            `SELECT b.booking_no, b.status, b.request_id, p.user_id AS providerUserId
             FROM bookings b
             JOIN service_requests r ON r.request_id = b.request_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN quotations q ON q.quotation_id = b.quotation_id
             JOIN provider_profiles p ON p.provider_id = q.provider_id
             WHERE b.booking_id = ? AND cp.user_id = ?`,
            [id, req.user.userId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }
        let booking = rows[0];
        let [result] = await db.query(
            "UPDATE bookings SET arrival_confirmed_at = CURRENT_TIMESTAMP WHERE booking_id = ? AND status = 'ARRIVED' AND arrival_confirmed_at IS NULL",
            [id]
        );
        if (result.affectedRows === 0) {
            return res.status(409).json({ message: booking.status === "ARRIVED" ? "You already confirmed the arrival" : "The provider has not reported arrival yet" });
        }
        await logEvent(db, { requestId: booking.request_id, bookingId: id, actorUserId: req.user.userId, type: "ARRIVAL_CONFIRMED", note: "Customer confirmed arrival" });
        await notify(db, booking.providerUserId, "Arrival confirmed",
            "The customer confirmed your arrival for " + booking.booking_no + ". You can start the service.", booking.request_id, id);
        res.json({ message: "Arrival confirmed. The provider can now start the work." });
    } catch (error) {
        serverError(res, error);
    }
};

// POST /api/customer/bookings/:id/pay   body: { method: "ESEWA" | "KHALTI" | "QR" }
// SIMULATED payment for the SYP demo: no real money moves and no real gateway is called.
// The transaction reference starts with "SIM-" so it can never be mistaken for a real payment.
// PAYMENT_PENDING -> PAID. The status checks are inside the UPDATEs, so a booking cannot be paid twice.
const payBooking = async (req, res) => {
    let id = toId(req.params.id);
    let method = req.body.method;
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    if (!["ESEWA", "KHALTI", "QR"].includes(method)) {
        return res.status(400).json({ message: "Please choose eSewa, Khalti or QR" });
    }

    let connection = await db.getConnection();
    try {
        let [rows] = await connection.query(BOOKING_SELECT + " WHERE b.booking_id = ? AND cp.user_id = ?", [id, req.user.userId]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }
        let booking = rows[0];
        if (booking.status !== "PAYMENT_PENDING" || booking.paymentStatus !== "PENDING") {
            return res.status(409).json({ message: "There is no payment waiting for this booking (status " + booking.status + ")" });
        }
        let transactionRef = "SIM-" + method + "-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();

        await connection.beginTransaction();
        let [payResult] = await connection.query(
            `UPDATE payments SET status = 'PAID', method = ?, transaction_ref = ?, paid_at = CURRENT_TIMESTAMP
             WHERE booking_id = ? AND status = 'PENDING'`,
            [method, transactionRef, id]
        );
        if (payResult.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ message: "This booking is already paid" });
        }
        await connection.query("UPDATE bookings SET status = 'PAID' WHERE booking_id = ? AND status = 'PAYMENT_PENDING'", [id]);
        let amount = Number(booking.paymentAmount);
        await logEvent(connection, { requestId: booking.requestId, bookingId: id, actorUserId: req.user.userId, type: "PAYMENT_PAID", oldStatus: "PAYMENT_PENDING", newStatus: "PAID", note: method + " " + transactionRef });
        let [providerRows] = await connection.query("SELECT user_id FROM provider_profiles WHERE provider_id = ?", [booking.providerId]);
        await notify(connection, providerRows[0].user_id, "Payment received",
            "The customer paid Rs. " + amount + " for " + booking.bookingNo + " (" + method + ").", booking.requestId, id);
        await connection.commit();

        res.json({ message: "Payment of Rs. " + amount + " successful", transactionRef: transactionRef, bookingId: id });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

// GET /api/customer/bookings/:id/receipt   (only for a paid booking)
const getReceipt = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    try {
        let [rows] = await db.query(BOOKING_SELECT + " WHERE b.booking_id = ? AND cp.user_id = ?", [id, req.user.userId]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }
        let booking = cleanBooking(rows[0]);
        if (booking.paymentStatus !== "PAID") {
            return res.status(409).json({ message: "This booking is not paid yet" });
        }
        let [customerRows] = await db.query("SELECT full_name, phone FROM users WHERE user_id = ?", [req.user.userId]);
        res.json({
            receiptNo: booking.transactionRef,
            paidAt: booking.paidAt,
            method: booking.paymentMethod,
            amount: booking.paymentAmount,
            bookingNo: booking.bookingNo,
            ticketNo: booking.ticketNo,
            serviceName: booking.serviceName,
            categoryName: booking.categoryName,
            workPerformed: booking.workPerformed,
            providerName: booking.providerName,
            customerName: customerRows[0].full_name,
            customerPhone: customerRows[0].phone,
            address: booking.houseNumber + ", " + booking.street + ", " + booking.areaName + ", " + booking.city,
            simulated: true
        });
    } catch (error) {
        serverError(res, error);
    }
};

// POST /api/customer/bookings/:id/review   body: { rating: 1-5, comment: "..." }
// Only after payment, and only once per booking (reviews.booking_id is UNIQUE). PAID -> REVIEWED.
const reviewBooking = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid booking id" });
    }
    let rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ message: "Please choose a rating from 1 to 5 stars" });
    }
    let comment = typeof req.body.comment === "string" ? req.body.comment.trim() : "";
    if (comment.length > 1000) {
        return res.status(400).json({ message: "Review must be 1000 characters or less" });
    }

    let connection = await db.getConnection();
    try {
        let [rows] = await connection.query(BOOKING_SELECT + " WHERE b.booking_id = ? AND cp.user_id = ?", [id, req.user.userId]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "Booking not found" });
        }
        let booking = rows[0];
        await connection.beginTransaction();
        let [result] = await connection.query("UPDATE bookings SET status = 'REVIEWED' WHERE booking_id = ? AND status = 'PAID'", [id]);
        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({ message: booking.status === "REVIEWED" ? "You already reviewed this booking" : "You can review only after paying" });
        }
        await connection.query("INSERT INTO reviews (booking_id, rating, comment) VALUES (?, ?, ?)", [id, rating, comment || null]);
        await logEvent(connection, { requestId: booking.requestId, bookingId: id, actorUserId: req.user.userId, type: "REVIEW_ADDED", oldStatus: "PAID", newStatus: "REVIEWED", note: rating + " stars" });
        let [providerRows] = await connection.query("SELECT user_id FROM provider_profiles WHERE provider_id = ?", [booking.providerId]);
        await notify(connection, providerRows[0].user_id, "New review",
            "You received " + rating + " star" + (rating > 1 ? "s" : "") + " for " + booking.bookingNo + ".", booking.requestId, id);
        await connection.commit();
        res.status(201).json({ message: "Thank you! Your review was saved." });
    } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "You already reviewed this booking" });
        }
        serverError(res, error);
    } finally {
        connection.release();
    }
};

module.exports = { getMyBookings, getMyBooking, confirmArrival, payBooking, getReceipt, reviewBooking, BOOKING_SELECT, cleanBooking, serverError, toId };
