import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import { niceDate } from "../JS/format.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

const statusText = {
    ACCEPTED: "Accepted - send a quotation",
    QUOTE_SUBMITTED: "Quotation sent - waiting for customer"
};

// Provider: the requests this provider accepted. Customer contact details are visible here.
const ProviderJobs = () => {
    const [jobs, setJobs] = useState(null);

    let loadJobs = async () => {
        let result = await apiRequest("/api/provider/jobs");
        if (result.ok) {
            setJobs(result.data);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        loadJobs();
    }, []);

    // give the request back before quoting, so another provider can take it
    let withdraw = async (job) => {
        let reason = window.prompt("Why can't you do " + job.ticketNo + "? (optional) The request will go back to other providers.", "");
        if (reason === null) {
            return;
        }
        let result = await apiRequest("/api/provider/jobs/" + job.id + "/withdraw", "POST", { reason: reason });
        showMessage(result);
        loadJobs();
    };

    return (
        <>
            <UserNavbar role="PROVIDER" active="My Jobs" />
            <main className="dashboard-main">
                <div className="table-top">
                    <div>
                        <h1 className="page-title">My jobs</h1>
                        <p className="page-text">Requests you accepted. The customer's contact details are shown here.</p>
                    </div>
                    <Link to="/provider-requests" className="outline-button">Find new requests</Link>
                </div>

                {jobs === null && <p>Loading jobs...</p>}
                {jobs !== null && jobs.length === 0 && (
                    <section className="manage-card">
                        <p className="empty-row">You have no jobs right now. <Link to="/provider-requests">See new requests</Link></p>
                    </section>
                )}

                {jobs !== null && jobs.map((job) => (
                    <section className="manage-card job-card" key={job.id}>
                        <div className="job-head">
                            <h2>{job.ticketNo} - {job.serviceName}</h2>
                            <span className={"badge status-" + job.status.toLowerCase()}>{statusText[job.status] || job.status}</span>
                        </div>
                        <dl className="detail-list">
                            <dt>Customer</dt><dd>{job.customerName}</dd>
                            <dt>Phone</dt><dd><a href={"tel:" + job.contactPhone}>{job.contactPhone}</a></dd>
                            <dt>Address</dt>
                            <dd>{job.houseNumber}, {job.street}{job.landmark ? ", " + job.landmark : ""}, {job.areaName}, {job.city}</dd>
                            <dt>Problem</dt><dd>{job.problemDescription}</dd>
                            <dt>Preferred time</dt><dd>{niceDate(job.preferredDate)}, {job.startTime} - {job.endTime}</dd>
                            <dt>Priority</dt><dd><span className={"badge priority-" + job.priority.toLowerCase()}>{job.priority}</span></dd>
                        </dl>
                        {job.status === "ACCEPTED" && (
                            <div className="manage-buttons">
                                <span className="small-text">Sending the quotation comes in the next step.</span>
                                <button className="outline-button danger-outline" onClick={() => withdraw(job)}>Withdraw</button>
                            </div>
                        )}
                    </section>
                ))}
            </main>
        </>
    );
};

export default ProviderJobs;
