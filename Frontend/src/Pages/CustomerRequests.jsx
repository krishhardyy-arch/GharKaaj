import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import { niceDate } from "../JS/format.js";
import { RatingText } from "../Components/Stars.jsx";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// words shown to the customer for each status
const statusText = {
    OPEN: "Waiting for provider",
    ACCEPTED: "Provider accepted - waiting for quotation",
    QUOTE_SUBMITTED: "Quotation received",
    BOOKED: "Booked",
    CANCELLED: "Cancelled"
};
const CANCELLABLE = ["OPEN", "ACCEPTED", "QUOTE_SUBMITTED"];

// Customer: list of own requests with details and cancel
const CustomerRequests = () => {
    const [requests, setRequests] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [filter, setFilter] = useState("ALL");
    const navigate = useNavigate();

    let loadRequests = async () => {
        let result = await apiRequest("/api/customer/requests");
        if (result.ok) {
            setRequests(result.data);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        loadRequests();
    }, []);

    let cancelRequest = async (request) => {
        let reason = window.prompt("Why do you want to cancel " + request.ticketNo + "? (optional)", "");
        if (reason === null) {
            return; // customer pressed Cancel in the box
        }
        let result = await apiRequest("/api/customer/requests/" + request.id + "/cancel", "PATCH", { reason: reason });
        showMessage(result);
        if (result.ok) {
            loadRequests();
        }
    };

    // accept or reject the provider's quotation
    let answerQuotation = async (request, decision) => {
        let reason = "";
        if (decision === "ACCEPTED") {
            if (!window.confirm("Accept the quotation of Rs. " + request.quoteAmount + " from " + request.providerName + "? This confirms the booking.")) {
                return;
            }
        } else {
            reason = window.prompt("Why are you rejecting this quotation? (optional) Your request will go to other providers.", "");
            if (reason === null) {
                return;
            }
        }
        let result = await apiRequest("/api/customer/requests/" + request.id + "/quotation", "PATCH", { decision: decision, reason: reason });
        showMessage(result);
        if (result.ok && decision === "ACCEPTED") {
            navigate("/customer-bookings");
            return;
        }
        loadRequests();
    };

    let shown = requests.filter((request) =>
        filter === "ALL" || (filter === "ACTIVE" ? request.status !== "CANCELLED" : request.status === "CANCELLED"));
    let selected = requests.find((request) => request.id === selectedId);

    return (
        <>
            <UserNavbar role="CUSTOMER" active="My Requests" />
            <main className="dashboard-main">
                <div className="table-top">
                    <div>
                        <h1 className="page-title">My requests</h1>
                        <p className="page-text">All the service requests you have created.</p>
                    </div>
                    <Link to="/customer-new-request" className="primary-button">+ New request</Link>
                </div>

                <div className="tab-row">
                    {[["ALL", "All"], ["ACTIVE", "Active"], ["CANCELLED", "Cancelled"]].map(([value, label]) => (
                        <button key={value} className={filter === value ? "tab-button active" : "tab-button"} onClick={() => setFilter(value)}>{label}</button>
                    ))}
                </div>

                <section className="manage-card">
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr><th>Ticket</th><th>Service</th><th>Area</th><th>Preferred time</th><th>Priority</th><th>Status</th><th>Action</th></tr>
                            </thead>
                            <tbody>
                                {shown.map((request) => (
                                    <tr key={request.id}>
                                        <td><b>{request.ticketNo}</b></td>
                                        <td>{request.serviceName}</td>
                                        <td>{request.areaName}</td>
                                        <td>{niceDate(request.preferredDate)}, {request.startTime}-{request.endTime}</td>
                                        <td><span className={"badge priority-" + request.priority.toLowerCase()}>{request.priority}</span></td>
                                        <td><span className={"badge status-" + request.status.toLowerCase()}>{statusText[request.status] || request.status}</span></td>
                                        <td>
                                            <div className="row-buttons">
                                                <button className="small-button" onClick={() => setSelectedId(request.id)}>
                                                    {request.status === "QUOTE_SUBMITTED" ? "View quotation" : "View"}
                                                </button>
                                                {CANCELLABLE.includes(request.status) &&
                                                    <button className="small-button danger" onClick={() => cancelRequest(request)}>Cancel</button>}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {shown.length === 0 && (
                                    <tr><td colSpan="7" className="empty-row">No requests yet. <Link to="/customer-new-request">Create your first request</Link></td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {selected && (
                    <section className="manage-card">
                        <div className="table-top">
                            <h2>Request {selected.ticketNo}</h2>
                            <button className="small-button" onClick={() => setSelectedId(null)}>Close</button>
                        </div>
                        <dl className="detail-list">
                            <dt>Service</dt><dd>{selected.serviceName} ({selected.categoryName})</dd>
                            <dt>Problem</dt><dd>{selected.problemDescription}</dd>
                            <dt>Contact</dt><dd>{selected.contactPhone}</dd>
                            <dt>Address</dt>
                            <dd>{selected.houseNumber}, {selected.street}{selected.landmark ? ", " + selected.landmark : ""}, {selected.areaName}, {selected.city}</dd>
                            <dt>Preferred time</dt><dd>{niceDate(selected.preferredDate)}, {selected.startTime} - {selected.endTime}</dd>
                            <dt>Priority</dt><dd>{selected.priority}</dd>
                            <dt>Status</dt><dd><span className={"badge status-" + selected.status.toLowerCase()}>{selected.status}</span> {statusText[selected.status]}</dd>
                            {selected.providerName && (<><dt>Provider</dt><dd>{selected.providerName}</dd></>)}
                            {selected.cancelReason && (<><dt>Cancel reason</dt><dd>{selected.cancelReason}</dd></>)}
                        </dl>
                        {selected.status === "QUOTE_SUBMITTED" && (
                            <div className="quote-card">
                                <h3>Quotation from {selected.providerName}</h3>
                                <RatingText rating={selected.providerAvgRating} count={selected.providerReviewCount} />
                                <p className="quote-amount">Rs. {selected.quoteAmount.toLocaleString("en-IN")}</p>
                                <p><b>What is included:</b> {selected.quoteNote}</p>
                                <p className="small-text">You pay only after the work is completed.</p>
                                <div className="manage-buttons">
                                    <button className="primary-button" onClick={() => answerQuotation(selected, "ACCEPTED")}>Accept quotation</button>
                                    <button className="outline-button danger-outline" onClick={() => answerQuotation(selected, "REJECTED")}>Reject</button>
                                </div>
                            </div>
                        )}
                        {selected.status === "BOOKED" && (
                            <p className="small-text">Booking {selected.bookingNo} is confirmed. <Link to="/customer-bookings">Open My Bookings</Link></p>
                        )}
                        {selected.status === "ACCEPTED" && (
                            <p className="small-text">{selected.providerName} accepted your request and will send you a quotation (price) soon.</p>
                        )}
                        {selected.status === "OPEN" && (
                            <p className="small-text">Your request is visible to verified providers who match the service, area and time. You will get a quotation after a provider accepts it.</p>
                        )}
                    </section>
                )}
            </main>
        </>
    );
};

export default CustomerRequests;
