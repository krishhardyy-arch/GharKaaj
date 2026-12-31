const db = require("../config/db");

// ------------------------------------------------------------------
// Admin monitoring: users (suspend / activate), requests, bookings, payments, reviews (hide / show).
// Every list accepts optional filters in the address, e.g. /api/admin/bookings?status=PAID&search=sita
// Filters are always sent as ? parameters (never glued into the SQL text), so they are safe from SQL injection.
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
// "sita" -> "%sita%" for LIKE; empty search matches everything
let like = (value) => "%" + (typeof value === "string" ? value.trim().slice(0, 100) : "") + "%";
let filterValue = (value, allowed) => (allowed.includes(value) ? value : "");

// GET /api/admin/users?role=CUSTOMER&status=ACTIVE&search=sita
const getUsers = async (req, res) => {
    let role = filterValue(req.query.role, ["CUSTOMER", "PROVIDER", "ADMIN"]);
    let status = filterValue(req.query.status, ["ACTIVE", "SUSPENDED", "DEACTIVATED"]);
    let search = like(req.query.search);
    try {
        let [rows] = await db.query(
            `SELECT u.user_id AS id, u.full_name AS fullName, u.email, u.phone, u.status, u.created_at AS createdAt,
                    r.role_name AS role, p.verification_status AS verificationStatus
             FROM users u
             JOIN roles r ON r.role_id = u.role_id
             LEFT JOIN provider_profiles p ON p.user_id = u.user_id
             WHERE (? = '' OR r.role_name = ?)
               AND (? = '' OR u.status = ?)
               AND (u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)
             ORDER BY u.created_at DESC, u.user_id DESC
             LIMIT 300`,
            [role, role, status, status, search, search, search]
        );
        res.json(rows);
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/admin/users/:id/status   body: { status: "SUSPENDED" | "ACTIVE" }
// A suspended user cannot log in, and an old login token stops working at once (middleware checks the status).
const changeUserStatus = async (req, res) => {
    let id = toId(req.params.id);
    let status = req.body.status;
    if (id === null) {
        return res.status(400).json({ message: "Invalid user id" });
    }
    if (status !== "ACTIVE" && status !== "SUSPENDED") {
        return res.status(400).json({ message: "Status must be ACTIVE or SUSPENDED" });
    }
    if (id === req.user.userId) {
        return res.status(409).json({ message: "You cannot change your own account" });
    }
    try {
        let [rows] = await db.query("SELECT u.full_name, u.status, r.role_name FROM users u JOIN roles r ON r.role_id = u.role_id WHERE u.user_id = ?", [id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }
        if (rows[0].role_name === "ADMIN") {
            return res.status(409).json({ message: "An admin account cannot be suspended here" });
        }
        if (rows[0].status === status) {
            return res.status(409).json({ message: rows[0].full_name + " is already " + status.toLowerCase() });
        }
        await db.query("UPDATE users SET status = ? WHERE user_id = ?", [status, id]);
        res.json({ message: rows[0].full_name + (status === "SUSPENDED" ? " has been suspended" : " is active again") });
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/admin/requests?status=OPEN&search=GK-2026
const getRequests = async (req, res) => {
    let status = filterValue(req.query.status, ["OPEN", "ACCEPTED", "QUOTE_SUBMITTED", "BOOKED", "CANCELLED"]);
    let search = like(req.query.search);
    try {
        let [rows] = await db.query(
            `SELECT r.request_id AS id, r.ticket_no AS ticketNo, r.status, r.priority, r.created_at AS createdAt,
                    r.preferred_date AS preferredDate, r.cancel_reason AS cancelReason,
                    s.name AS serviceName, a.area_name AS areaName,
                    cu.full_name AS customerName, pu.full_name AS providerName
             FROM service_requests r
             JOIN services s ON s.service_id = r.service_id
             JOIN service_areas a ON a.area_id = r.area_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             LEFT JOIN provider_profiles p ON p.provider_id = r.assigned_provider_id
             LEFT JOIN users pu ON pu.user_id = p.user_id
             WHERE (? = '' OR r.status = ?)
               AND (r.ticket_no LIKE ? OR cu.full_name LIKE ? OR s.name LIKE ? OR a.area_name LIKE ?)
             ORDER BY r.created_at DESC, r.request_id DESC
             LIMIT 300`,
            [status, status, search, search, search, search]
        );
        res.json(rows);
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/admin/bookings?status=PAID&search=raj
const getBookings = async (req, res) => {
    let status = filterValue(req.query.status, ["BOOKED", "ARRIVED", "IN_PROGRESS", "SERVICE_COMPLETED", "PAYMENT_PENDING", "PAID", "REVIEWED", "CANCELLED"]);
    let search = like(req.query.search);
    try {
        let [rows] = await db.query(
            `SELECT b.booking_id AS id, b.booking_no AS bookingNo, b.status, b.scheduled_date AS scheduledDate,
                    b.agreed_amount AS agreedAmount, b.created_at AS createdAt, b.cancel_reason AS cancelReason,
                    r.ticket_no AS ticketNo, s.name AS serviceName,
                    cu.full_name AS customerName, pu.full_name AS providerName, pay.status AS paymentStatus
             FROM bookings b
             JOIN service_requests r ON r.request_id = b.request_id
             JOIN services s ON s.service_id = r.service_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             JOIN quotations q ON q.quotation_id = b.quotation_id
             JOIN provider_profiles p ON p.provider_id = q.provider_id
             JOIN users pu ON pu.user_id = p.user_id
             LEFT JOIN payments pay ON pay.booking_id = b.booking_id
             WHERE (? = '' OR b.status = ?)
               AND (b.booking_no LIKE ? OR r.ticket_no LIKE ? OR cu.full_name LIKE ? OR pu.full_name LIKE ? OR s.name LIKE ?)
             ORDER BY b.created_at DESC, b.booking_id DESC
             LIMIT 300`,
            [status, status, search, search, search, search, search]
        );
        res.json(rows.map((row) => ({ ...row, agreedAmount: Number(row.agreedAmount) })));
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/admin/payments?status=PAID   (with the total of paid payments)
const getPayments = async (req, res) => {
    let status = filterValue(req.query.status, ["PENDING", "PAID", "FAILED", "REFUNDED"]);
    try {
        let [rows] = await db.query(
            `SELECT pay.payment_id AS id, pay.amount, pay.method, pay.status, pay.transaction_ref AS transactionRef,
                    pay.paid_at AS paidAt, pay.created_at AS createdAt,
                    b.booking_no AS bookingNo, cu.full_name AS customerName, pu.full_name AS providerName
             FROM payments pay
             JOIN bookings b ON b.booking_id = pay.booking_id
             JOIN service_requests r ON r.request_id = b.request_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             JOIN quotations q ON q.quotation_id = b.quotation_id
             JOIN provider_profiles p ON p.provider_id = q.provider_id
             JOIN users pu ON pu.user_id = p.user_id
             WHERE (? = '' OR pay.status = ?)
             ORDER BY pay.created_at DESC, pay.payment_id DESC
             LIMIT 300`,
            [status, status]
        );
        let payments = rows.map((row) => ({ ...row, amount: Number(row.amount) }));
        let paid = payments.filter((p) => p.status === "PAID");
        res.json({
            totalPaid: Math.round(paid.reduce((sum, p) => sum + p.amount, 0) * 100) / 100,
            paidCount: paid.length,
            pendingCount: payments.filter((p) => p.status === "PENDING").length,
            payments: payments
        });
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/admin/reviews
const getReviews = async (req, res) => {
    try {
        let [rows] = await db.query(
            `SELECT rv.review_id AS id, rv.rating, rv.comment, rv.is_hidden AS isHidden, rv.created_at AS createdAt,
                    b.booking_no AS bookingNo, cu.full_name AS customerName, pu.full_name AS providerName
             FROM reviews rv
             JOIN bookings b ON b.booking_id = rv.booking_id
             JOIN service_requests r ON r.request_id = b.request_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             JOIN quotations q ON q.quotation_id = b.quotation_id
             JOIN provider_profiles p ON p.provider_id = q.provider_id
             JOIN users pu ON pu.user_id = p.user_id
             ORDER BY rv.created_at DESC, rv.review_id DESC
             LIMIT 300`
        );
        res.json(rows.map((row) => ({ ...row, isHidden: Boolean(row.isHidden) })));
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/admin/reviews/:id/visibility   body: { isHidden: true }
// A hidden review is not shown to customers and does not count in the provider's average rating.
const setReviewVisibility = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid review id" });
    }
    if (typeof req.body.isHidden !== "boolean") {
        return res.status(400).json({ message: "isHidden must be true or false" });
    }
    try {
        let [result] = await db.query("UPDATE reviews SET is_hidden = ? WHERE review_id = ?", [req.body.isHidden, id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Review not found" });
        }
        res.json({ message: req.body.isHidden ? "Review hidden" : "Review visible again" });
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = { getUsers, changeUserStatus, getRequests, getBookings, getPayments, getReviews, setReviewVisibility };
