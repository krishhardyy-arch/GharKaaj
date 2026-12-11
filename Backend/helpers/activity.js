// ------------------------------------------------------------------
// Two small helpers used by many controllers:
//   notify()   -> saves an in-app notification for one user (notifications table)
//   logEvent() -> saves one line of history for a request/booking (service_events table)
// Text is cut to the column size, so a long message can never make MySQL reject the row.
// "connection" can be the pool (db) or a transaction connection.
// ------------------------------------------------------------------

const cut = (text, size) => (text === null || text === undefined ? null : String(text).slice(0, size));

const notify = async (connection, userId, title, message, requestId = null, bookingId = null) => {
    await connection.query(
        "INSERT INTO notifications (user_id, title, message, request_id, booking_id) VALUES (?, ?, ?, ?, ?)",
        [userId, cut(title, 100), cut(message, 255), requestId, bookingId]
    );
};

const logEvent = async (connection, { requestId, bookingId = null, actorUserId = null, type, oldStatus = null, newStatus = null, note = null }) => {
    await connection.query(
        `INSERT INTO service_events (request_id, booking_id, actor_user_id, event_type, old_status, new_status, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [requestId, bookingId, actorUserId, cut(type, 40), cut(oldStatus, 30), cut(newStatus, 30), cut(note, 255)]
    );
};

module.exports = { notify, logEvent, cut };
