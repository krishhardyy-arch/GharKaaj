const db = require("../config/db");

// ------------------------------------------------------------------
// In-app notifications (the bell). Rows are written by helpers/activity.js notify()
// whenever something happens: accepted, quotation, booking, arrival, completion, payment, review.
// Every user can only see and change their own notifications.
// ------------------------------------------------------------------

let serverError = (res, error) => {
    console.log(error);
    res.status(500).json({ message: "Something went wrong on the server" });
};

// GET /api/notifications   latest 30 + how many are unread
const getMyNotifications = async (req, res) => {
    try {
        let [rows] = await db.query(
            `SELECT notification_id AS id, title, message, request_id AS requestId, booking_id AS bookingId,
                    is_read AS isRead, created_at AS createdAt
             FROM notifications WHERE user_id = ?
             ORDER BY created_at DESC, notification_id DESC LIMIT 30`,
            [req.user.userId]
        );
        let [countRows] = await db.query("SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND is_read = FALSE", [req.user.userId]);
        res.json({
            unreadCount: Number(countRows[0].total),
            notifications: rows.map((row) => ({ ...row, isRead: Boolean(row.isRead) }))
        });
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/notifications/:id/read
const markRead = async (req, res) => {
    let id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: "Invalid notification id" });
    }
    try {
        let [result] = await db.query("UPDATE notifications SET is_read = TRUE WHERE notification_id = ? AND user_id = ?", [id, req.user.userId]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Notification not found" });
        }
        res.json({ message: "Marked as read" });
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/notifications/read-all
const markAllRead = async (req, res) => {
    try {
        await db.query("UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE", [req.user.userId]);
        res.json({ message: "All notifications marked as read" });
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = { getMyNotifications, markRead, markAllRead };
