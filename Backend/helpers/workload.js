const db = require("../config/db");

// How many jobs a provider is busy with right now:
//  - requests the provider accepted that are not booked yet (ACCEPTED, QUOTE_SUBMITTED)
//  - bookings of the provider that are not finished (BOOKED, ARRIVED, IN_PROGRESS)
// The provider of a booking is the provider of its quotation (no provider_id column in bookings, 3NF).
const countActiveJobs = async (providerId, connection = db) => {
    let [requestRows] = await connection.query(
        "SELECT COUNT(*) AS total FROM service_requests WHERE assigned_provider_id = ? AND status IN ('ACCEPTED', 'QUOTE_SUBMITTED')",
        [providerId]
    );
    let [bookingRows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM bookings b JOIN quotations q ON q.quotation_id = b.quotation_id
         WHERE q.provider_id = ? AND b.status IN ('BOOKED', 'ARRIVED', 'IN_PROGRESS')`,
        [providerId]
    );
    return Number(requestRows[0].total) + Number(bookingRows[0].total);
};

module.exports = { countActiveJobs };
