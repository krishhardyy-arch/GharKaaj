import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import { niceDate } from "../JS/format.js";
import Stars, { RatingText } from "../Components/Stars.jsx";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// words shown to the customer for each booking status
const statusText = {
    BOOKED: "Booked - provider will come at the scheduled time",
    ARRIVED: "Provider has arrived",
    IN_PROGRESS: "Service in progress",
    SERVICE_COMPLETED: "Service completed",
    PAYMENT_PENDING: "Service completed - payment pending",
    PAID: "Paid",
    REVIEWED: "Paid and reviewed",
    CANCELLED: "Cancelled"
};
// the steps of a booking, in order (used for the small progress bar)
const STEPS = ["BOOKED", "ARRIVED", "IN_PROGRESS", "PAYMENT_PENDING", "PAID", "REVIEWED"];
const STEP_NAMES = ["Booked", "Arrived", "In progress", "Completed", "Paid", "Reviewed"];

// Customer: bookings created from accepted quotations
const CustomerBookings = () => {
    const [bookings, setBookings] = useState(null);
    const [paying, setPaying] = useState(null);   // { bookingId, method } while the payment box is open
    const [reviews, setReviews] = useState({});   // { bookingId: { rating, comment } } typed by the customer
    const navigate = useNavigate();

    let loadBookings = async () => {
        let result = await apiRequest("/api/customer/bookings");
        if (result.ok) {
            setBookings(result.data);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        loadBookings();
    }, []);

    // SIMULATED payment: no real money and no real gateway, the backend saves a "SIM-..." reference
    let payNow = async (booking) => {
        let result = await apiRequest("/api/customer/bookings/" + booking.id + "/pay", "POST", { method: paying.method });
        showMessage(result);
        setPaying(null);
        if (result.ok) {
            navigate("/customer-receipt/" + booking.id);
        } else {
            loadBookings();
        }
    };

    let changeReview = (bookingId, field, value) => {
        setReviews({ ...reviews, [bookingId]: { rating: 0, comment: "", ...reviews[bookingId], [field]: value } });
    };

    // rating and review after payment (only once per booking)
    let sendReview = async (booking) => {
        let form = reviews[booking.id] || { rating: 0, comment: "" };
        if (form.rating < 1) {
            alert("Please choose 1 to 5 stars");
            return;
        }
        let result = await apiRequest("/api/customer/bookings/" + booking.id + "/review", "POST", form);
        showMessage(result);
        loadBookings();
    };

    // the provider pressed "I've Arrived"; the customer confirms it
    let confirmArrival = async (booking) => {
        if (!window.confirm("Is " + booking.providerName + " at your place now?")) {
            return;
        }
        let result = await apiRequest("/api/customer/bookings/" + booking.id + "/confirm-arrival", "PATCH");
        showMessage(result);
        loadBookings();
    };

    return (
        <>
            <UserNavbar role="CUSTOMER" active="My Bookings" />
            <main className="dashboard-main">
                <div className="table-top">
                    <div>
                        <h1 className="page-title">My bookings</h1>
                        <p className="page-text">A booking is created when you accept a quotation. You pay only after the work is completed.</p>
                    </div>
                    <button className="outline-button" onClick={loadBookings}>Refresh</button>
                </div>

                {bookings === null && <p>Loading bookings...</p>}
                {bookings !== null && bookings.length === 0 && (
                    <section className="manage-card">
                        <p className="empty-row">No bookings yet. Accept a quotation in <Link to="/customer-requests">My Requests</Link> to create one.</p>
                    </section>
                )}

                {bookings !== null && bookings.map((booking) => {
                    let stepIndex = STEPS.indexOf(booking.status === "SERVICE_COMPLETED" ? "PAYMENT_PENDING" : booking.status);
                    return (
                        <section className="manage-card job-card" key={booking.id}>
                            <div className="job-head">
                                <h2>{booking.bookingNo} - {booking.serviceName}</h2>
                                <span className={"badge status-" + booking.status.toLowerCase()}>{statusText[booking.status] || booking.status}</span>
                            </div>
                            {booking.status !== "CANCELLED" && (
                                <div className="booking-steps">
                                    {STEP_NAMES.map((name, index) => (
                                        <span key={name} className={index <= stepIndex ? "done" : ""}>{name}</span>
                                    ))}
                                </div>
                            )}
                            <dl className="detail-list">
                                <dt>Provider</dt>
                                <dd>
                                    {booking.providerName} (<a href={"tel:" + booking.providerPhone}>{booking.providerPhone}</a>){" "}
                                    <RatingText rating={booking.providerAvgRating} count={booking.providerReviewCount} />
                                </dd>
                                <dt>Scheduled</dt><dd>{niceDate(booking.scheduledDate)}, {booking.startTime} - {booking.endTime}</dd>
                                <dt>Agreed price</dt><dd><b>Rs. {booking.agreedAmount.toLocaleString("en-IN")}</b> ({booking.quoteNote})</dd>
                                <dt>Address</dt><dd>{booking.houseNumber}, {booking.street}{booking.landmark ? ", " + booking.landmark : ""}, {booking.areaName}, {booking.city}</dd>
                                <dt>Problem</dt><dd>{booking.problemDescription}</dd>
                                <dt>Ticket</dt><dd>{booking.ticketNo}</dd>
                            </dl>
                            {booking.status === "ARRIVED" && !booking.arrivalConfirmedAt && (
                                <div className="action-box">
                                    <p><b>{booking.providerName} says they have arrived.</b> Please confirm when they are at your place.</p>
                                    <button className="primary-button" onClick={() => confirmArrival(booking)}>Confirm arrival</button>
                                </div>
                            )}
                            {booking.status === "ARRIVED" && booking.arrivalConfirmedAt && (
                                <p className="small-text">You confirmed the arrival. The provider will start the work now.</p>
                            )}
                            {booking.status === "IN_PROGRESS" && (
                                <p className="small-text">The work is in progress. You will pay after the provider completes the service.</p>
                            )}
                            {booking.completedAt && (
                                <div className="completion-box">
                                    <h3>Work completed</h3>
                                    <dl className="detail-list">
                                        <dt>Work performed</dt><dd>{booking.workPerformed}</dd>
                                        {booking.materialsUsed && (<><dt>Materials used</dt><dd>{booking.materialsUsed}</dd></>)}
                                        {booking.completionNotes && (<><dt>Notes</dt><dd>{booking.completionNotes}</dd></>)}
                                    </dl>
                                </div>
                            )}
                            {booking.status === "PAYMENT_PENDING" && (
                                <div className="action-box">
                                    <p><b>Payment pending: Rs. {booking.paymentAmount.toLocaleString("en-IN")}</b></p>
                                    {(paying === null || paying.bookingId !== booking.id) && (
                                        <button className="primary-button" onClick={() => setPaying({ bookingId: booking.id, method: null })}>Pay now</button>
                                    )}
                                    {paying !== null && paying.bookingId === booking.id && (
                                        <div className="pay-box">
                                            <p className="sim-banner">SIMULATED PAYMENT (test mode) - no real money is charged</p>
                                            <p>Choose a payment method:</p>
                                            <div className="pay-methods">
                                                {[["ESEWA", "eSewa"], ["KHALTI", "Khalti"], ["QR", "Scan QR"]].map(([value, label]) => (
                                                    <button key={value} className={"pay-method method-" + value.toLowerCase() + (paying.method === value ? " chosen" : "")}
                                                        onClick={() => setPaying({ bookingId: booking.id, method: value })}>{label}</button>
                                                ))}
                                            </div>
                                            {paying.method === "QR" && (
                                                <div className="fake-qr" aria-label="Sample QR code (simulation)">
                                                    {Array.from({ length: 49 }).map((_, i) => <span key={i} className={(i * 7 + i % 5) % 3 === 0 ? "dark" : ""}></span>)}
                                                </div>
                                            )}
                                            {paying.method && (
                                                <div className="manage-buttons section-gap">
                                                    <button className="primary-button" onClick={() => payNow(booking)}>
                                                        Pay Rs. {booking.paymentAmount.toLocaleString("en-IN")} with {paying.method === "QR" ? "QR" : paying.method === "ESEWA" ? "eSewa" : "Khalti"}
                                                    </button>
                                                    <button className="outline-button" onClick={() => setPaying(null)}>Cancel</button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                            {booking.status === "PAID" && (
                                <div className="action-box">
                                    <p><b>How was the service?</b> Rate {booking.providerName}.</p>
                                    <Stars value={(reviews[booking.id] || {}).rating || 0} onChange={(number) => changeReview(booking.id, "rating", number)} />
                                    <div className="form-field section-gap">
                                        <label htmlFor={"comment-" + booking.id}>Review (optional)</label>
                                        <textarea id={"comment-" + booking.id} rows="2" maxLength="1000" placeholder="What went well? What could be better?"
                                            value={(reviews[booking.id] || {}).comment || ""} onChange={(e) => changeReview(booking.id, "comment", e.target.value)} />
                                    </div>
                                    <button className="primary-button section-gap" onClick={() => sendReview(booking)}>Submit review</button>
                                </div>
                            )}
                            {booking.status === "REVIEWED" && (
                                <p className="small-text">Your review: <Stars value={booking.reviewRating} /> {booking.reviewComment}</p>
                            )}
                            {(booking.status === "PAID" || booking.status === "REVIEWED") && (
                                <p className="small-text">
                                    Paid Rs. {booking.paymentAmount.toLocaleString("en-IN")} ({booking.paymentMethod}).{" "}
                                    <Link to={"/customer-receipt/" + booking.id}>View receipt</Link>
                                </p>
                            )}
                        </section>
                    );
                })}
            </main>
        </>
    );
};

export default CustomerBookings;
