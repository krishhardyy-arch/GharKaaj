import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import { niceDate } from "../JS/format.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// Provider: requests that match the provider's skills, areas and working times (wireframe 4)
const ProviderRequests = () => {
    const [data, setData] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const navigate = useNavigate();

    let loadRequests = async () => {
        let result = await apiRequest("/api/provider/requests");
        if (result.ok) {
            setData(result.data);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        loadRequests();
    }, []);

    // Accept: the backend gives the job only to the first provider, others get a message
    let acceptRequest = async (request) => {
        if (!window.confirm("Accept " + request.ticketNo + " (" + request.serviceName + ")? You will then send a quotation.")) {
            return;
        }
        let result = await apiRequest("/api/provider/requests/" + request.id + "/accept", "POST");
        showMessage(result);
        if (result.ok) {
            navigate("/provider-jobs");
        } else {
            setSelectedId(null);
            loadRequests();
        }
    };

    // Decline: the request is hidden for this provider only, other providers can still take it
    let declineRequest = async (request) => {
        let reason = window.prompt("Why are you declining " + request.ticketNo + "? (optional)", "");
        if (reason === null) {
            return;
        }
        let result = await apiRequest("/api/provider/requests/" + request.id + "/decline", "POST", { reason: reason });
        showMessage(result);
        setSelectedId(null);
        loadRequests();
    };

    if (data === null) {
        return (
            <>
                <UserNavbar role="PROVIDER" active="New Requests" />
                <main className="dashboard-main"><p>Loading requests...</p></main>
            </>
        );
    }

    let selected = data.requests.find((request) => request.id === selectedId);

    return (
        <>
            <UserNavbar role="PROVIDER" active="New Requests" />
            <main className="dashboard-main">
                <div className="table-top">
                    <div>
                        <h1 className="page-title">New requests</h1>
                        <p className="page-text">
                            Matched to your skills, service area and availability. Account: <span className={"badge status-" + data.verificationStatus.toLowerCase()}>{data.verificationStatus}</span>
                        </p>
                    </div>
                    <button className="outline-button" onClick={loadRequests}>Refresh</button>
                </div>

                <div className="summary-row">
                    <div className="summary-box"><span>New requests</span><b>{data.requests.length}</b></div>
                    <div className="summary-box"><span>Active jobs</span><b>{data.activeJobs} / {data.maxActiveJobs}</b></div>
                    <div className="summary-box"><span>Available for new requests</span><b>{data.isAcceptingRequests ? "On" : "Off"}</b></div>
                    <div className="summary-box"><span>Account</span><b className="summary-small">{data.verificationStatus}</b></div>
                </div>

                {!data.eligible && (
                    <section className="status-box status-pending">
                        <p>{data.reason}</p>
                        <p className="small-text"><Link to="/provider-profile">Go to my profile</Link></p>
                    </section>
                )}

                <section className="status-box info-box">
                    You see an OPEN request only if you are approved and available, it is for one of your skills, it is in one of your
                    service areas, and its preferred time fits your working time on that day. The first provider who accepts gets the job.
                </section>

                <section className="manage-card section-gap">
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr><th>Ticket</th><th>Category</th><th>Problem</th><th>Area</th><th>Date / time</th><th>Priority</th><th>Action</th></tr>
                            </thead>
                            <tbody>
                                {data.requests.map((request) => (
                                    <tr key={request.id}>
                                        <td><b>{request.ticketNo}</b></td>
                                        <td>{request.categoryName}</td>
                                        <td>{request.serviceName}</td>
                                        <td>{request.areaName}</td>
                                        <td>{niceDate(request.preferredDate)}, {request.startTime}-{request.endTime}</td>
                                        <td><span className={"badge priority-" + request.priority.toLowerCase()}>{request.priority}</span></td>
                                        <td>
                                            <div className="row-buttons">
                                                <button className="small-button" onClick={() => setSelectedId(request.id)}>View</button>
                                                <button className="small-button accept" onClick={() => acceptRequest(request)}>Accept</button>
                                                <button className="small-button danger" onClick={() => declineRequest(request)}>Decline</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {data.requests.length === 0 && (
                                    <tr><td colSpan="7" className="empty-row">No matching requests right now</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {selected && (
                    <section className="manage-card">
                        <div className="table-top">
                            <h2>Request {selected.ticketNo} details</h2>
                            <button className="small-button" onClick={() => setSelectedId(null)}>Close</button>
                        </div>
                        <dl className="detail-list">
                            <dt>Service</dt><dd>{selected.serviceName} ({selected.categoryName})</dd>
                            <dt>Problem</dt><dd>{selected.problemDescription}</dd>
                            <dt>Location</dt><dd>{selected.street}{selected.landmark ? ", " + selected.landmark : ""}, {selected.areaName}, {selected.city}</dd>
                            <dt>Preferred time</dt><dd>{niceDate(selected.preferredDate)}, {selected.startTime} - {selected.endTime}</dd>
                            <dt>Priority</dt><dd>{selected.priority}</dd>
                        </dl>
                        <p className="small-text">The customer's house number and phone number are shown only after you accept the request.</p>
                        <div className="manage-buttons section-gap">
                            <button className="primary-button" onClick={() => acceptRequest(selected)}>Accept request</button>
                            <button className="outline-button danger-outline" onClick={() => declineRequest(selected)}>Decline</button>
                        </div>
                    </section>
                )}
            </main>
        </>
    );
};

export default ProviderRequests;
