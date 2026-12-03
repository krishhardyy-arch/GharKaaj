const db = require("../config/db");

// ------------------------------------------------------------------
// Provider "New Requests" (wireframe 4) = basic MATCHING.
// A provider sees an OPEN request only when ALL of these are true:
//   1. the provider is APPROVED, the account is ACTIVE and "available for new requests" is on
//   2. the provider is not over the workload limit (max_active_jobs)
//   3. skill:  the request's service is in provider_skills
//   4. area:   the request's area is in provider_service_areas
//   5. time:   the provider works on that day and the preferred time fits inside a working slot
//   6. the provider did not decline this request before (request_exclusions)
// Steps 3, 4 and 6 are done by SQL. Step 5 is done in JavaScript because it is easier to read.
// Accept / decline comes in the next module.
// ------------------------------------------------------------------

let serverError = (res, error) => {
    console.log(error);
    // unknown column / missing table = the MySQL database is older than the code
    if (error.code === "ER_BAD_FIELD_ERROR" || error.code === "ER_NO_SUCH_TABLE") {
        return res.status(500).json({ message: "Database is out of date: " + error.sqlMessage + ". Run the files in database/migrations." });
    }
    res.status(500).json({ message: "Something went wrong on the server" });
};
let todayText = () => {
    let now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
};
// "2026-12-09" -> 0 (Sunday) ... 6 (Saturday), same numbers as provider_availability.day_of_week
let dayOfWeek = (dateText) => {
    let [y, m, d] = dateText.split("-").map(Number);
    return new Date(y, m - 1, d).getDay();
};
// "9:00:00" or "09:00" -> "09:00" so that text comparison works
let hhmm = (value) => String(value).padStart(8, "0").slice(0, 5);

// GET /api/provider/requests
const getMatchingRequests = async (req, res) => {
    try {
        let [providerRows] = await db.query(
            `SELECT p.provider_id, p.verification_status, p.is_accepting_requests, p.max_active_jobs, u.status AS account_status
             FROM provider_profiles p JOIN users u ON u.user_id = p.user_id
             WHERE p.user_id = ?`,
            [req.user.userId]
        );
        if (providerRows.length === 0) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let provider = providerRows[0];

        // workload: active bookings of this provider (provider of a booking = provider of its quotation)
        let [jobRows] = await db.query(
            `SELECT COUNT(*) AS total
             FROM bookings b JOIN quotations q ON q.quotation_id = b.quotation_id
             WHERE q.provider_id = ? AND b.status IN ('BOOKED', 'ARRIVED', 'IN_PROGRESS')`,
            [provider.provider_id]
        );
        let activeJobs = Number(jobRows[0].total);

        let answer = {
            verificationStatus: provider.verification_status,
            isAcceptingRequests: Boolean(provider.is_accepting_requests),
            activeJobs: activeJobs,
            maxActiveJobs: provider.max_active_jobs,
            eligible: true,
            reason: "",
            requests: []
        };

        // rule 1 and 2: if the provider cannot receive requests, say why and send an empty list
        if (provider.verification_status !== "APPROVED") {
            answer.eligible = false;
            answer.reason = "Your account is not approved yet. Only approved providers receive requests.";
        } else if (provider.account_status !== "ACTIVE") {
            answer.eligible = false;
            answer.reason = "Your account is not active.";
        } else if (!provider.is_accepting_requests) {
            answer.eligible = false;
            answer.reason = "You turned off 'Available for new requests' in your profile.";
        } else if (activeJobs >= provider.max_active_jobs) {
            answer.eligible = false;
            answer.reason = "You already have " + activeJobs + " active jobs (maximum " + provider.max_active_jobs + ").";
        }
        if (!answer.eligible) {
            return res.json(answer);
        }

        // rules 3, 4 and 6 in SQL. House number and phone are NOT sent, the provider sees them only after accepting.
        let [rows] = await db.query(
            `SELECT r.request_id AS id, r.ticket_no AS ticketNo, r.priority, r.problem_description AS problemDescription,
                    r.preferred_date AS preferredDate, r.preferred_start_time AS startTime, r.preferred_end_time AS endTime,
                    r.street, r.landmark, r.created_at AS createdAt,
                    s.name AS serviceName, c.name AS categoryName, a.area_name AS areaName, a.city
             FROM service_requests r
             JOIN services s ON s.service_id = r.service_id
             JOIN service_categories c ON c.category_id = s.category_id
             JOIN service_areas a ON a.area_id = r.area_id
             WHERE r.status = 'OPEN'
               AND r.preferred_date >= ?
               AND r.service_id IN (SELECT service_id FROM provider_skills WHERE provider_id = ?)
               AND r.area_id IN (SELECT area_id FROM provider_service_areas WHERE provider_id = ?)
               AND r.request_id NOT IN (SELECT request_id FROM request_exclusions WHERE provider_id = ?)
             ORDER BY CASE r.priority WHEN 'URGENT' THEN 1 WHEN 'HIGH' THEN 2 ELSE 3 END, r.created_at`,
            [todayText(), provider.provider_id, provider.provider_id, provider.provider_id]
        );

        // rule 5 in JavaScript: the preferred time must fit inside one working slot on that day
        let [slots] = await db.query(
            "SELECT day_of_week, start_time, end_time FROM provider_availability WHERE provider_id = ?",
            [provider.provider_id]
        );
        answer.requests = rows
            .map((row) => ({ ...row, startTime: hhmm(row.startTime), endTime: hhmm(row.endTime) }))
            .filter((row) => slots.some((slot) =>
                Number(slot.day_of_week) === dayOfWeek(row.preferredDate) &&
                hhmm(slot.start_time) <= row.startTime &&
                hhmm(slot.end_time) >= row.endTime));

        res.json(answer);
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = { getMatchingRequests };
