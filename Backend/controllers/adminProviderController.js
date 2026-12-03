const db = require("../config/db");
const { loadProviderProfile } = require("./providerController");

// ------------------------------------------------------------------
// Admin provider verification (wireframe 6).
// Only APPROVED providers will receive service requests, so the admin
// checks the provider's details and approves or rejects with a reason.
// ------------------------------------------------------------------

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
// GROUP_CONCAT gives "Fan Repair,AC Repair", this turns it into "Fan Repair, AC Repair"
let niceList = (text) => (text ? text.split(",").join(", ") : "");

// GET /api/admin/providers
// gives every provider with a short summary, and how many are PENDING / APPROVED / REJECTED
const getProviders = async (req, res) => {
    try {
        let [rows] = await db.query(
            `SELECT p.provider_id AS id, u.full_name AS fullName, u.phone, u.email,
                    u.status AS accountStatus, u.created_at AS appliedAt,
                    p.experience_years AS experienceYears, p.verification_status AS verificationStatus,
                    (SELECT GROUP_CONCAT(DISTINCT c.name)
                       FROM provider_skills ps
                       JOIN services s ON s.service_id = ps.service_id
                       JOIN service_categories c ON c.category_id = s.category_id
                      WHERE ps.provider_id = p.provider_id) AS categories,
                    (SELECT GROUP_CONCAT(s.name)
                       FROM provider_skills ps
                       JOIN services s ON s.service_id = ps.service_id
                      WHERE ps.provider_id = p.provider_id) AS skills,
                    (SELECT GROUP_CONCAT(a.area_name)
                       FROM provider_service_areas pa
                       JOIN service_areas a ON a.area_id = pa.area_id
                      WHERE pa.provider_id = p.provider_id) AS areas
             FROM provider_profiles p
             JOIN users u ON u.user_id = p.user_id
             ORDER BY u.created_at DESC`
        );

        let counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
        let providers = rows.map((row) => {
            counts[row.verificationStatus] += 1;
            return {
                ...row,
                categories: niceList(row.categories),
                skills: niceList(row.skills),
                areas: niceList(row.areas)
            };
        });

        res.json({ counts: counts, providers: providers });
    } catch (error) {
        serverError(res, error);
    }
};

// GET /api/admin/providers/:id   full details for the "Provider details" box
const getProviderDetails = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid provider id" });
    }
    try {
        let profile = await loadProviderProfile(id);
        if (profile === null) {
            return res.status(404).json({ message: "Provider not found" });
        }
        res.json(profile);
    } catch (error) {
        serverError(res, error);
    }
};

// PATCH /api/admin/providers/:id/verification
// body: { decision: "APPROVED" }  or  { decision: "REJECTED", reason: "ID number is missing" }
const decideVerification = async (req, res) => {
    let id = toId(req.params.id);
    let { decision, reason } = req.body;

    if (id === null) {
        return res.status(400).json({ message: "Invalid provider id" });
    }
    if (decision !== "APPROVED" && decision !== "REJECTED") {
        return res.status(400).json({ message: "Decision must be APPROVED or REJECTED" });
    }

    // a reason is required when rejecting, so the provider knows what to fix
    let cleanReason = typeof reason === "string" ? reason.trim() : "";
    if (decision === "REJECTED" && (cleanReason.length < 5 || cleanReason.length > 255)) {
        return res.status(400).json({ message: "Please write a rejection reason (5 to 255 characters)" });
    }

    try {
        let profile = await loadProviderProfile(id);
        if (profile === null) {
            return res.status(404).json({ message: "Provider not found" });
        }
        if (profile.verificationStatus === decision) {
            return res.status(409).json({ message: "This provider is already " + decision.toLowerCase() });
        }
        // a provider without skills or areas could never be matched, so do not approve yet
        if (decision === "APPROVED" && (profile.skills.length === 0 || profile.areas.length === 0)) {
            return res.status(409).json({ message: "This provider has not added skills and service areas yet. Approve after the profile is complete" });
        }

        await db.query(
            `UPDATE provider_profiles
             SET verification_status = ?, rejection_reason = ?, verified_by = ?, verified_at = CURRENT_TIMESTAMP
             WHERE provider_id = ?`,
            [decision, decision === "REJECTED" ? cleanReason : null, req.user.userId, id]
        );

        // in-app notification for the provider (notifications table)
        let [userRows] = await db.query("SELECT user_id FROM provider_profiles WHERE provider_id = ?", [id]);
        let title = decision === "APPROVED" ? "Account approved" : "Account rejected";
        let message = decision === "APPROVED"
            ? "Your provider account is verified. You can now receive service requests."
            : "Your provider account was rejected. Reason: " + cleanReason;
        await db.query(
            "INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)",
            [userRows[0].user_id, title, message.slice(0, 255)]
        );

        res.json({ message: decision === "APPROVED" ? profile.fullName + " has been approved" : profile.fullName + " has been rejected" });
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = { getProviders, getProviderDetails, decideVerification };
