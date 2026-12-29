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
    QUOTE_SUBMITTED: "Quotation sent - waiting for customer",
    BOOKED: "Booked"
};
const bookingText = {
    BOOKED: "Booked - go to the customer at the scheduled time",
    ARRIVED: "Arrived - waiting for customer confirmation",
    IN_PROGRESS: "Service in progress",
    SERVICE_COMPLETED: "Completed",
    PAYMENT_PENDING: "Completed - waiting for payment"
};

// Provider: the requests this provider accepted. Customer contact details are visible here.
const ProviderJobs = () => {
    const [jobs, setJobs] = useState(null);
    const [quoteForms, setQuoteForms] = useState({}); // { requestId: { amount, note } } typed by the provider
    const [doneForms, setDoneForms] = useState({});   // { bookingId: { workPerformed, materialsUsed, completionNotes } }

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

    // booking steps: "I've Arrived" and "Start Service"
    let bookingAction = async (job, action, question) => {
        if (!window.confirm(question)) {
            return;
        }
        let result = await apiRequest("/api/provider/bookings/" + job.bookingId + "/" + action, "PATCH");
        showMessage(result);
        loadJobs();
    };

    let changeDone = (bookingId, field, value) => {
        setDoneForms({ ...doneForms, [bookingId]: { workPerformed: "", materialsUsed: "", completionNotes: "", ...doneForms[bookingId], [field]: value } });
    };

    // finish the job: the backend asks the customer for payment only now
    let completeService = async (job) => {
        let form = doneForms[job.bookingId] || { workPerformed: "", materialsUsed: "", completionNotes: "" };
        if (form.workPerformed.trim().length < 10) {
            alert("Please describe the work you did (at least 10 characters)");
            return;
        }
        if (!window.confirm("Mark " + job.bookingNo + " as completed? The customer will be asked to pay Rs. " + job.agreedAmount + ".")) {
            return;
        }
        let result = await apiRequest("/api/provider/bookings/" + job.bookingId + "/complete", "PATCH", form);
        showMessage(result);
        if (result.ok) {
            loadJobs();
        }
    };

    let changeQuote = (jobId, field, value) => {
        setQuoteForms({ ...quoteForms, [jobId]: { amount: "", note: "", ...quoteForms[jobId], [field]: value } });
    };

    // send the price to the customer
    let sendQuotation = async (job) => {
        let form = quoteForms[job.id] || { amount: "", note: "" };
        let amount = Number(form.amount);
        if (!Number.isFinite(amount) || amount < 100) {
            alert("Please enter the amount in rupees (at least Rs. 100)");
            return;
        }
        if (form.note.trim().length < 10) {
            alert("Please write what the price includes (at least 10 characters)");
            return;
        }
        if (!window.confirm("Send a quotation of Rs. " + amount + " for " + job.ticketNo + "?")) {
            return;
        }
        let result = await apiRequest("/api/provider/jobs/" + job.id + "/quotation", "POST", { amount: amount, note: form.note });
        showMessage(result);
        if (result.ok) {
            loadJobs();
        }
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
                    <div className="manage-buttons">
                        <button className="outline-button" onClick={loadJobs}>Refresh</button>
                        <Link to="/provider-requests" className="outline-button">Find new requests</Link>
                    </div>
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
                            {job.bookingStatus
                                ? <span className={"badge status-" + job.bookingStatus.toLowerCase()}>{job.bookingNo}: {bookingText[job.bookingStatus] || job.bookingStatus}</span>
                                : <span className={"badge status-" + job.status.toLowerCase()}>{statusText[job.status] || job.status}</span>}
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
                            <div className="quote-box">
                                <h3>Send a quotation</h3>
                                <div className="quote-form">
                                    <label htmlFor={"amount-" + job.id}>Amount (Rs.) <span className="required">*</span></label>
                                    <input type="number" id={"amount-" + job.id} min="100" step="50" placeholder="e.g. 1500"
                                        value={(quoteForms[job.id] || {}).amount || ""} onChange={(e) => changeQuote(job.id, "amount", e.target.value)} />
                                    <label htmlFor={"note-" + job.id}>What is included <span className="required">*</span></label>
                                    <textarea id={"note-" + job.id} rows="3" maxLength="500" placeholder="e.g. Inspection and gas refill. Spare parts not included."
                                        value={(quoteForms[job.id] || {}).note || ""} onChange={(e) => changeQuote(job.id, "note", e.target.value)} />
                                </div>
                                <div className="manage-buttons">
                                    <button className="primary-button" onClick={() => sendQuotation(job)}>Send quotation</button>
                                    <button className="outline-button danger-outline" onClick={() => withdraw(job)}>Withdraw</button>
                                </div>
                            </div>
                        )}
                        {job.status === "QUOTE_SUBMITTED" && (
                            <p className="small-text">You quoted <b>Rs. {job.quoteAmount.toLocaleString("en-IN")}</b> ({job.quoteNote}). Waiting for the customer to accept.</p>
                        )}
                        {job.bookingStatus && (
                            <p className="small-text">Agreed price <b>Rs. {job.agreedAmount.toLocaleString("en-IN")}</b>. Scheduled {niceDate(job.scheduledDate)}, {job.startTime} - {job.endTime}.</p>
                        )}
                        {job.bookingStatus === "BOOKED" && (
                            <div className="action-box">
                                <p>When you reach the customer's place, press the button below.</p>
                                <button className="primary-button" onClick={() => bookingAction(job, "arrive", "Are you at the customer's place now?")}>I've arrived</button>
                            </div>
                        )}
                        {job.bookingStatus === "ARRIVED" && !job.arrivalConfirmedAt && (
                            <p className="small-text">Waiting for the customer to press Confirm Arrival. Press Refresh after they confirm.</p>
                        )}
                        {job.bookingStatus === "ARRIVED" && job.arrivalConfirmedAt && (
                            <div className="action-box">
                                <p>The customer confirmed your arrival. You can start the work.</p>
                                <button className="primary-button" onClick={() => bookingAction(job, "start", "Start the service now?")}>Start service</button>
                            </div>
                        )}
                        {job.bookingStatus === "IN_PROGRESS" && (
                            <div className="quote-box">
                                <h3>Complete the service</h3>
                                <div className="quote-form">
                                    <label htmlFor={"work-" + job.bookingId}>Work performed <span className="required">*</span></label>
                                    <textarea id={"work-" + job.bookingId} rows="3" maxLength="2000" placeholder="e.g. Replaced the thermostat and refilled the gas"
                                        value={(doneForms[job.bookingId] || {}).workPerformed || ""} onChange={(e) => changeDone(job.bookingId, "workPerformed", e.target.value)} />
                                    <label htmlFor={"materials-" + job.bookingId}>Materials used</label>
                                    <input type="text" id={"materials-" + job.bookingId} maxLength="500" placeholder="optional, e.g. Thermostat"
                                        value={(doneForms[job.bookingId] || {}).materialsUsed || ""} onChange={(e) => changeDone(job.bookingId, "materialsUsed", e.target.value)} />
                                    <label htmlFor={"notes-" + job.bookingId}>Notes for the customer</label>
                                    <input type="text" id={"notes-" + job.bookingId} maxLength="500" placeholder="optional"
                                        value={(doneForms[job.bookingId] || {}).completionNotes || ""} onChange={(e) => changeDone(job.bookingId, "completionNotes", e.target.value)} />
                                </div>
                                <button className="primary-button" onClick={() => completeService(job)}>Complete service</button>
                            </div>
                        )}
                        {job.bookingStatus === "PAYMENT_PENDING" && (
                            <p className="small-text">Completed. Waiting for the customer to pay <b>Rs. {job.agreedAmount.toLocaleString("en-IN")}</b>.</p>
                        )}
                    </section>
                ))}
            </main>
        </>
    );
};

export default ProviderJobs;
