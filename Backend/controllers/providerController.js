const db = require("../config/db");
const { ratingSelect, toRating } = require("../helpers/rating");

// ------------------------------------------------------------------
// Provider profile: skills, service areas and weekly availability.
// Only a logged in PROVIDER can use these functions (see providerRoutes.js).
// These three things are what the matching step will use later:
//   skill  -> provider_skills          (which services the provider can do)
//   area   -> provider_service_areas   (where the provider can go)
//   time   -> provider_availability    (when the provider works)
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

// "14:30" or "14:30:00" -> "14:30", anything else -> null
let toTime = (value) => {
    if (typeof value !== "string") {
        return null;
    }
    let match = value.match(/^([01]\d|2[0-3]):([0-5]\d)(:00)?$/);
    return match ? match[1] + ":" + match[2] : null;
};

// checks that the value is a list of positive whole numbers, removes repeated ids
// gives back the clean list, or null when the value is wrong
let toIdList = (value) => {
    if (!Array.isArray(value)) {
        return null;
    }
    let ids = [];
    for (let item of value) {
        let number = Number(item);
        if (!Number.isInteger(number) || number <= 0) {
            return null;
        }
        if (!ids.includes(number)) {
            ids.push(number);
        }
    }
    return ids;
};

// the provider_profiles row belongs to the users row, so we find it with the user id from the token
let findProviderId = async (userId) => {
    let [rows] = await db.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [userId]);
    return rows.length > 0 ? rows[0].provider_id : null;
};

// reads everything about one provider. Used by the provider page AND by the admin verification page,
// so it is exported at the bottom of this file
const loadProviderProfile = async (providerId) => {
    let [rows] = await db.query(
        `SELECT p.provider_id, p.bio, p.experience_years, p.id_document_number,
                p.verification_status, p.rejection_reason, p.verified_at,
                p.is_accepting_requests, p.max_active_jobs,
                u.full_name, u.email, u.phone, u.status AS account_status, u.created_at,
                admin.full_name AS verified_by_name,
                ${ratingSelect("p.provider_id")}
         FROM provider_profiles p
         JOIN users u ON u.user_id = p.user_id
         LEFT JOIN users admin ON admin.user_id = p.verified_by
         WHERE p.provider_id = ?`,
        [providerId]
    );
    if (rows.length === 0) {
        return null;
    }
    let row = rows[0];

    let [skills] = await db.query(
        `SELECT s.service_id AS id, s.name, c.name AS categoryName
         FROM provider_skills ps
         JOIN services s ON s.service_id = ps.service_id
         JOIN service_categories c ON c.category_id = s.category_id
         WHERE ps.provider_id = ?
         ORDER BY c.name, s.name`,
        [providerId]
    );
    let [areas] = await db.query(
        `SELECT a.area_id AS id, a.city, a.area_name AS areaName
         FROM provider_service_areas pa
         JOIN service_areas a ON a.area_id = pa.area_id
         WHERE pa.provider_id = ?
         ORDER BY a.city, a.area_name`,
        [providerId]
    );
    let [slots] = await db.query(
        `SELECT day_of_week AS dayOfWeek, start_time AS startTime, end_time AS endTime
         FROM provider_availability
         WHERE provider_id = ?
         ORDER BY day_of_week, start_time`,
        [providerId]
    );

    return {
        providerId: row.provider_id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        accountStatus: row.account_status,
        appliedAt: row.created_at,
        bio: row.bio || "",
        experienceYears: row.experience_years,
        idDocumentNumber: row.id_document_number || "",
        verificationStatus: row.verification_status,
        rejectionReason: row.rejection_reason,
        verifiedAt: row.verified_at,
        verifiedByName: row.verified_by_name,
        isAcceptingRequests: Boolean(row.is_accepting_requests),
        maxActiveJobs: row.max_active_jobs,
        averageRating: toRating(row.providerAvgRating),
        reviewCount: Number(row.providerReviewCount || 0),
        skills: skills,
        areas: areas,
        // MySQL gives TIME as "14:00:00", the page only needs "14:00"
        availability: slots.map((slot) => ({
            dayOfWeek: slot.dayOfWeek,
            startTime: String(slot.startTime).slice(0, 5),
            endTime: String(slot.endTime).slice(0, 5)
        }))
    };
};

// GET /api/provider/profile
const getMyProviderProfile = async (req, res) => {
    try {
        let providerId = await findProviderId(req.user.userId);
        if (providerId === null) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        res.json(await loadProviderProfile(providerId));
    } catch (error) {
        serverError(res, error);
    }
};

// PUT /api/provider/profile   body: { bio, experienceYears, idDocumentNumber, isAcceptingRequests }
const updateMyDetails = async (req, res) => {
    let { bio, experienceYears, idDocumentNumber, isAcceptingRequests } = req.body;

    if (bio !== undefined && bio !== null && typeof bio !== "string") {
        return res.status(400).json({ message: "About me must be text" });
    }
    bio = isText(bio) ? bio.trim() : null;
    if (bio !== null && bio.length > 1000) {
        return res.status(400).json({ message: "About me must be 1000 characters or less" });
    }

    let experience = Number(experienceYears);
    if (!Number.isInteger(experience) || experience < 0 || experience > 60) {
        return res.status(400).json({ message: "Experience must be a whole number between 0 and 60" });
    }

    let idNumber = isText(idDocumentNumber) ? idDocumentNumber.trim() : null;
    if (idNumber !== null && idNumber.length > 50) {
        return res.status(400).json({ message: "ID document number must be 50 characters or less" });
    }

    if (typeof isAcceptingRequests !== "boolean") {
        return res.status(400).json({ message: "isAcceptingRequests must be true or false" });
    }

    try {
        let providerId = await findProviderId(req.user.userId);
        if (providerId === null) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        await db.query(
            `UPDATE provider_profiles
             SET bio = ?, experience_years = ?, id_document_number = ?, is_accepting_requests = ?
             WHERE provider_id = ?`,
            [bio, experience, idNumber, isAcceptingRequests, providerId]
        );
        res.json({ message: "Profile details saved" });
    } catch (error) {
        serverError(res, error);
    }
};

// PUT /api/provider/skills   body: { serviceIds: [6, 8] }
// the old list is deleted and the new list is saved, inside one transaction
const updateMySkills = async (req, res) => {
    let serviceIds = toIdList(req.body.serviceIds);
    if (serviceIds === null) {
        return res.status(400).json({ message: "serviceIds must be a list of service ids" });
    }
    if (serviceIds.length === 0) {
        return res.status(400).json({ message: "Please choose at least one service you can do" });
    }
    if (serviceIds.length > 20) {
        return res.status(400).json({ message: "You can choose up to 20 services" });
    }

    let connection = await db.getConnection();
    try {
        let [providerRows] = await connection.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [req.user.userId]);
        if (providerRows.length === 0) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let providerId = providerRows[0].provider_id;

        // every chosen service must exist and be active (inside an active category)
        let [valid] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM services s
             JOIN service_categories c ON c.category_id = s.category_id
             WHERE s.service_id IN (?) AND s.is_active = TRUE AND c.is_active = TRUE`,
            [serviceIds]
        );
        if (Number(valid[0].total) !== serviceIds.length) {
            return res.status(400).json({ message: "One or more chosen services are not available" });
        }

        await connection.beginTransaction();
        await connection.query("DELETE FROM provider_skills WHERE provider_id = ?", [providerId]);
        for (let serviceId of serviceIds) {
            await connection.query("INSERT INTO provider_skills (provider_id, service_id) VALUES (?, ?)", [providerId, serviceId]);
        }
        await connection.commit();

        res.json({ message: "Skills saved" });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

// PUT /api/provider/areas   body: { areaIds: [2, 3] }
const updateMyAreas = async (req, res) => {
    let areaIds = toIdList(req.body.areaIds);
    if (areaIds === null) {
        return res.status(400).json({ message: "areaIds must be a list of area ids" });
    }
    if (areaIds.length === 0) {
        return res.status(400).json({ message: "Please choose at least one service area" });
    }
    if (areaIds.length > 20) {
        return res.status(400).json({ message: "You can choose up to 20 areas" });
    }

    let connection = await db.getConnection();
    try {
        let [providerRows] = await connection.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [req.user.userId]);
        if (providerRows.length === 0) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let providerId = providerRows[0].provider_id;

        let [valid] = await connection.query(
            "SELECT COUNT(*) AS total FROM service_areas WHERE area_id IN (?) AND is_active = TRUE",
            [areaIds]
        );
        if (Number(valid[0].total) !== areaIds.length) {
            return res.status(400).json({ message: "One or more chosen areas are not available" });
        }

        await connection.beginTransaction();
        await connection.query("DELETE FROM provider_service_areas WHERE provider_id = ?", [providerId]);
        for (let areaId of areaIds) {
            await connection.query("INSERT INTO provider_service_areas (provider_id, area_id) VALUES (?, ?)", [providerId, areaId]);
        }
        await connection.commit();

        res.json({ message: "Service areas saved" });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

// PUT /api/provider/availability
// body: { slots: [ { dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }, ... ] }
// dayOfWeek: 0 = Sunday ... 6 = Saturday
const updateMyAvailability = async (req, res) => {
    let slots = req.body.slots;
    if (!Array.isArray(slots)) {
        return res.status(400).json({ message: "slots must be a list" });
    }
    if (slots.length === 0) {
        return res.status(400).json({ message: "Please add at least one working time" });
    }
    if (slots.length > 21) {
        return res.status(400).json({ message: "You can add up to 21 working times" });
    }

    // checking each slot
    let cleanSlots = [];
    for (let slot of slots) {
        let day = Number(slot.dayOfWeek);
        let start = toTime(slot.startTime);
        let end = toTime(slot.endTime);
        if (!Number.isInteger(day) || day < 0 || day > 6) {
            return res.status(400).json({ message: "Day must be between Sunday and Saturday" });
        }
        if (start === null || end === null) {
            return res.status(400).json({ message: "Please enter start and end time for every row" });
        }
        // "09:00" < "17:00" works because both have the same HH:MM format
        if (end <= start) {
            return res.status(400).json({ message: "End time must be after start time" });
        }
        cleanSlots.push({ day: day, start: start, end: end });
    }

    // two slots on the same day must not overlap, for example 9-12 and 11-14
    for (let i = 0; i < cleanSlots.length; i++) {
        for (let j = i + 1; j < cleanSlots.length; j++) {
            let a = cleanSlots[i];
            let b = cleanSlots[j];
            if (a.day === b.day && a.start < b.end && b.start < a.end) {
                return res.status(400).json({ message: "Two working times on the same day are overlapping" });
            }
        }
    }

    let connection = await db.getConnection();
    try {
        let [providerRows] = await connection.query("SELECT provider_id FROM provider_profiles WHERE user_id = ?", [req.user.userId]);
        if (providerRows.length === 0) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let providerId = providerRows[0].provider_id;

        await connection.beginTransaction();
        await connection.query("DELETE FROM provider_availability WHERE provider_id = ?", [providerId]);
        for (let slot of cleanSlots) {
            await connection.query(
                "INSERT INTO provider_availability (provider_id, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?)",
                [providerId, slot.day, slot.start + ":00", slot.end + ":00"]
            );
        }
        await connection.commit();

        res.json({ message: "Availability saved" });
    } catch (error) {
        await connection.rollback();
        serverError(res, error);
    } finally {
        connection.release();
    }
};

// POST /api/provider/resubmit
// a REJECTED provider fixes the profile and asks the admin to check again
const resubmitForVerification = async (req, res) => {
    try {
        let providerId = await findProviderId(req.user.userId);
        if (providerId === null) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let profile = await loadProviderProfile(providerId);
        if (profile.verificationStatus !== "REJECTED") {
            return res.status(409).json({ message: "Only a rejected profile can be sent again" });
        }
        if (profile.skills.length === 0 || profile.areas.length === 0) {
            return res.status(409).json({ message: "Add your skills and service areas before sending again" });
        }
        await db.query(
            `UPDATE provider_profiles
             SET verification_status = 'PENDING', rejection_reason = NULL, verified_by = NULL, verified_at = NULL
             WHERE provider_id = ?`,
            [providerId]
        );
        res.json({ message: "Your profile has been sent to the admin again" });
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/provider/reviews   (the provider's own reviews, newest first; hidden ones are marked)
const getMyReviews = async (req, res) => {
    try {
        let providerId = await findProviderId(req.user.userId);
        if (providerId === null) {
            return res.status(404).json({ message: "Provider profile not found" });
        }
        let [rows] = await db.query(
            `SELECT rv.review_id AS id, rv.rating, rv.comment, rv.is_hidden AS isHidden, rv.created_at AS createdAt,
                    b.booking_no AS bookingNo, s.name AS serviceName, cu.full_name AS customerName
             FROM reviews rv
             JOIN bookings b ON b.booking_id = rv.booking_id
             JOIN quotations q ON q.quotation_id = b.quotation_id
             JOIN service_requests r ON r.request_id = b.request_id
             JOIN services s ON s.service_id = r.service_id
             JOIN customer_profiles cp ON cp.customer_id = r.customer_id
             JOIN users cu ON cu.user_id = cp.user_id
             WHERE q.provider_id = ?
             ORDER BY rv.created_at DESC, rv.review_id DESC`,
            [providerId]
        );
        let profile = await loadProviderProfile(providerId);
        res.json({
            averageRating: profile.averageRating,
            reviewCount: profile.reviewCount,
            // only the first name of the customer is shown, for privacy
            reviews: rows.map((row) => ({ ...row, isHidden: Boolean(row.isHidden), customerName: row.customerName.split(" ")[0] }))
        });
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = {
    getMyReviews,
    loadProviderProfile,
    getMyProviderProfile,
    updateMyDetails,
    updateMySkills,
    updateMyAreas,
    updateMyAvailability,
    resubmitForVerification
};
