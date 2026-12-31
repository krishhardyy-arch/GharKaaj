import { useState, useEffect } from "react";
import AdminSidebar from "../Components/AdminSidebar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// "2026-11-11 10:20:00" or a date object -> "11 Nov 2026"
let showDate = (value) => {
    if (!value) {
        return "";
    }
    let date = new Date(value);
    if (isNaN(date)) {
        return String(value).slice(0, 10);
    }
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

// Admin provider verification page (wireframe 6)
const AdminProviders = () => {
    const [providers, setProviders] = useState([]);
    const [counts, setCounts] = useState({ PENDING: 0, APPROVED: 0, REJECTED: 0 });
    const [tab, setTab] = useState("PENDING");
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState(null);     // full details of the provider being checked
    const [reason, setReason] = useState("");
    const [confirming, setConfirming] = useState(null); // "APPROVED" or "REJECTED" while the confirm box is open

    let loadProviders = async () => {
        let result = await apiRequest("/api/admin/providers");
        if (result.ok) {
            setProviders(result.data.providers);
            setCounts(result.data.counts);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        loadProviders();
    }, []);

    let openDetails = async (id) => {
        let result = await apiRequest("/api/admin/providers/" + id);
        if (result.ok) {
            setSelected(result.data);
            setReason("");
            setConfirming(null);
        } else {
            showMessage(result);
        }
    };

    // first click shows the confirm box, so the admin does not approve or reject by mistake
    let askConfirm = (decision) => {
        if (decision === "REJECTED" && reason.trim().length < 5) {
            alert("Please write a rejection reason (at least 5 characters) so the provider knows what to fix");
            return;
        }
        setConfirming(decision);
    };

    let sendDecision = async () => {
        let result = await apiRequest("/api/admin/providers/" + selected.providerId + "/verification", "PATCH", {
            decision: confirming,
            reason: reason
        });
        showMessage(result);
        setConfirming(null);
        if (result.ok) {
            await loadProviders();
            await openDetails(selected.providerId);
        }
    };

    // providers of the open tab that match the search text (name, phone or category)
    let text = search.trim().toLowerCase();
    let shownProviders = providers.filter((provider) =>
        provider.verificationStatus === tab &&
        (provider.fullName.toLowerCase().includes(text) ||
            provider.phone.includes(text) ||
            provider.categories.toLowerCase().includes(text)));

    let tabNames = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" };

    return (
        <div className="admin-layout">
            <AdminSidebar active="Providers" />
            <main className="admin-content">
                <h1 className="page-title">Provider verification</h1>
                <p className="page-text">Only APPROVED providers receive service requests.</p>

                <div className="tab-row">
                    {Object.keys(tabNames).map((status) => (
                        <button key={status} className={tab === status ? "tab-button active" : "tab-button"}
                            onClick={() => setTab(status)}>
                            {tabNames[status]} ({counts[status]})
                        </button>
                    ))}
                </div>

                <section className="manage-card">
                    <div className="table-top">
                        <h2>{tabNames[tab]} providers ({shownProviders.length})</h2>
                        <input type="text" className="search-box" placeholder="Search by name, phone or category"
                            aria-label="Search provider" value={search} onChange={(e) => setSearch(e.target.value)} />
                    </div>
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr>
                                    <th>Provider</th><th>Phone</th><th>Category</th><th>Skills</th>
                                    <th>Experience</th><th>Service area</th><th>Applied</th><th>Status</th><th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {shownProviders.map((provider) => (
                                    <tr key={provider.id}>
                                        <td><b>{provider.fullName}</b></td>
                                        <td>{provider.phone}</td>
                                        <td>{provider.categories || "-"}</td>
                                        <td>{provider.skills || "Not added"}</td>
                                        <td>{provider.experienceYears} yrs</td>
                                        <td>{provider.areas || "Not added"}</td>
                                        <td>{showDate(provider.appliedAt)}</td>
                                        <td><span className={"badge status-" + provider.verificationStatus.toLowerCase()}>{tabNames[provider.verificationStatus]}</span></td>
                                        <td><button className="small-button" onClick={() => openDetails(provider.id)}>View details</button></td>
                                    </tr>
                                ))}
                                {shownProviders.length === 0 && (
                                    <tr><td colSpan="9" className="empty-row">No {tabNames[tab].toLowerCase()} providers</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {selected && (
                    <section className="manage-card" id="provider-details">
                        <div className="table-top">
                            <h2>Provider details: {selected.fullName}</h2>
                            <button className="small-button" onClick={() => setSelected(null)}>Close</button>
                        </div>
                        <dl className="detail-list">
                            <dt>Phone</dt><dd>{selected.phone}</dd>
                            <dt>Email</dt><dd>{selected.email}</dd>
                            <dt>Offered services</dt>
                            <dd>{selected.skills.length > 0
                                ? selected.skills.map((skill) => skill.name + " (" + skill.categoryName + ")").join(", ")
                                : <span className="warning-text">No skills added yet</span>}</dd>
                            <dt>Experience</dt><dd>{selected.experienceYears} years</dd>
                            <dt>Rating</dt><dd>{selected.reviewCount > 0 ? selected.averageRating + " / 5 (" + selected.reviewCount + " reviews)" : "No reviews yet"}</dd>
                            <dt>About</dt><dd>{selected.bio || "-"}</dd>
                            <dt>ID number</dt><dd>{selected.idDocumentNumber || <span className="warning-text">Not given</span>}</dd>
                            <dt>Service areas</dt>
                            <dd>{selected.areas.length > 0
                                ? selected.areas.map((area) => area.areaName + ", " + area.city).join(" | ")
                                : <span className="warning-text">No areas added yet</span>}</dd>
                            <dt>Availability</dt>
                            <dd>{selected.availability.length > 0
                                ? selected.availability.map((slot) => dayNames[slot.dayOfWeek] + " " + slot.startTime + "-" + slot.endTime).join(", ")
                                : "Not added"}</dd>
                            <dt>Applied</dt><dd>{showDate(selected.appliedAt)}</dd>
                            <dt>Status</dt>
                            <dd>
                                <span className={"badge status-" + selected.verificationStatus.toLowerCase()}>{selected.verificationStatus}</span>
                                {selected.verifiedByName && " by " + selected.verifiedByName + " on " + showDate(selected.verifiedAt)}
                            </dd>
                            {selected.rejectionReason && (<><dt>Last reason</dt><dd>{selected.rejectionReason}</dd></>)}
                        </dl>

                        {/* the reason box is not needed when the provider is already rejected */}
                        {selected.verificationStatus !== "REJECTED" && (
                        <div className="form-field">
                            <label htmlFor="reject-reason">Rejection reason <span className="required">*</span></label>
                            <textarea id="reject-reason" rows="3" maxLength="255" placeholder="Required if you reject this provider"
                                value={reason} onChange={(e) => setReason(e.target.value)} />
                        </div>
                        )}
                        <div className="manage-buttons">
                            {selected.verificationStatus !== "APPROVED" &&
                                <button className="primary-button" onClick={() => askConfirm("APPROVED")}>Approve</button>}
                            {selected.verificationStatus !== "REJECTED" &&
                                <button className="outline-button danger-outline" onClick={() => askConfirm("REJECTED")}>Reject</button>}
                        </div>

                        {confirming && (
                            <div className="confirm-box">
                                <h3>{confirming === "APPROVED" ? "Approve " : "Reject "}{selected.fullName}?</h3>
                                <p>{confirming === "APPROVED"
                                    ? "They will start receiving matching service requests."
                                    : "They will not receive requests and will see your reason."}</p>
                                <div className="manage-buttons">
                                    <button className="primary-button" onClick={sendDecision}>
                                        {confirming === "APPROVED" ? "Confirm approval" : "Confirm rejection"}
                                    </button>
                                    <button className="outline-button" onClick={() => setConfirming(null)}>Go back</button>
                                </div>
                            </div>
                        )}
                    </section>
                )}
            </main>
        </div>
    );
};

export default AdminProviders;
