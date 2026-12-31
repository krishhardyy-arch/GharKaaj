const db = require("../config/db");
const { toRating } = require("../helpers/rating");

// ------------------------------------------------------------------
// Service history (customer) and job history with earnings (provider).
// History = bookings that are finished: PAID, REVIEWED (or CANCELLED).
// ------------------------------------------------------------------

let serverError = (res, error) => {
    console.log(error);
    if (error.code === "ER_BAD_FIELD_ERROR" || error.code === "ER_NO_SUCH_TABLE") {
        return res.status(500).json({ message: "Database is out of date: " + error.sqlMessage + ". Run the files in database/migrations." });
    }
    res.status(500).json({ message: "Something went wrong on the server" });
};

const HISTORY_SELECT = `
    SELECT b.booking_id AS id, b.booking_no AS bookingNo, b.status, b.scheduled_date AS scheduledDate,
           b.completed_at AS completedAt, b.agreed_amount AS agreedAmount, b.work_performed AS workPerformed,
           b.cancel_reason AS cancelReason,
           r.ticket_no AS ticketNo, s.name AS serviceName, c.name AS categoryName, a.area_name AS areaName,
           pu.full_name AS providerName, cu.full_name AS customerName,
           pay.amount AS paidAmount, pay.method AS paymentMethod, pay.paid_at AS paidAt, pay.status AS paymentStatus,
           rv.rating, rv.comment AS reviewComment
    FROM bookings b
    JOIN service_requests r ON r.request_id = b.request_id
    JOIN services s ON s.service_id = r.service_id
    JOIN service_categories c ON c.category_id = s.category_id
    JOIN service_areas a ON a.area_id = r.area_id
    JOIN customer_profiles cp ON cp.customer_id = r.customer_id
    JOIN users cu ON cu.user_id = cp.user_id
    JOIN quotations q ON q.quotation_id = b.quotation_id
    JOIN provider_profiles p ON p.provider_id = q.provider_id
    JOIN users pu ON pu.user_id = p.user_id
    LEFT JOIN payments pay ON pay.booking_id = b.booking_id
    LEFT JOIN reviews rv ON rv.booking_id = b.booking_id`;

// DECIMAL text -> number; only money that was really paid is counted
let cleanHistory = (row) => ({
    ...row,
    agreedAmount: Number(row.agreedAmount),
    paidAmount: row.paymentStatus === "PAID" ? Number(row.paidAmount) : 0
});

// GET /api/customer/history
const getCustomerHistory = async (req, res) => {
    try {
        let [rows] = await db.query(
            HISTORY_SELECT + " WHERE cp.user_id = ? AND b.status IN ('PAID', 'REVIEWED', 'CANCELLED') ORDER BY b.completed_at DESC, b.booking_id DESC",
            [req.user.userId]
        );
        let items = rows.map(cleanHistory);
        let totalSpent = items.reduce((sum, item) => sum + item.paidAmount, 0);
        res.json({
            servicesDone: items.filter((item) => item.status !== "CANCELLED").length,
            totalSpent: Math.round(totalSpent * 100) / 100,
            items: items.map((item) => ({ ...item, customerName: undefined }))
        });
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/provider/history   (with total earnings and average rating)
const getProviderHistory = async (req, res) => {
    try {
        let [rows] = await db.query(
            HISTORY_SELECT + " WHERE p.user_id = ? AND b.status IN ('PAID', 'REVIEWED', 'CANCELLED') ORDER BY b.completed_at DESC, b.booking_id DESC",
            [req.user.userId]
        );
        let items = rows.map(cleanHistory);
        let totalEarned = items.reduce((sum, item) => sum + item.paidAmount, 0);
        let rated = items.filter((item) => item.rating !== null && item.rating !== undefined);
        let average = rated.length > 0 ? toRating(rated.reduce((sum, item) => sum + Number(item.rating), 0) / rated.length) : null;
        res.json({
            jobsDone: items.filter((item) => item.status !== "CANCELLED").length,
            totalEarned: Math.round(totalEarned * 100) / 100,
            averageRating: average,
            // only the customer's first name is shown in the provider's history
            items: items.map((item) => ({ ...item, customerName: item.customerName.split(" ")[0], providerName: undefined }))
        });
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = { getCustomerHistory, getProviderHistory };
