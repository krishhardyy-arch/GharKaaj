import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

const methodNames = { ESEWA: "eSewa", KHALTI: "Khalti", QR: "QR payment" };

// Customer: payment receipt of one booking. "Print" also lets the user save it as a PDF.
const CustomerReceipt = () => {
    const { id } = useParams();   // booking id from the address, e.g. /customer-receipt/5
    const [receipt, setReceipt] = useState(null);

    useEffect(() => {
        let loadReceipt = async () => {
            let result = await apiRequest("/api/customer/bookings/" + id + "/receipt");
            if (result.ok) {
                setReceipt(result.data);
            } else {
                showMessage(result);
            }
        };
        loadReceipt();
    }, [id]);

    return (
        <>
            <UserNavbar role="CUSTOMER" active="My Bookings" />
            <main className="dashboard-main">
                {receipt === null && <p>Loading receipt...</p>}
                {receipt !== null && (
                    <section className="manage-card receipt">
                        <div className="receipt-head">
                            <div>
                                <h1>GharKaaj</h1>
                                <p className="small-text">Payment receipt</p>
                            </div>
                            <span className="badge status-paid">PAID</span>
                        </div>
                        {receipt.simulated && <p className="sim-banner">Simulated payment for the project demo - no real money was charged</p>}
                        <dl className="detail-list">
                            <dt>Receipt no</dt><dd>{receipt.receiptNo}</dd>
                            <dt>Paid on</dt><dd>{new Date(receipt.paidAt).toLocaleString("en-GB")}</dd>
                            <dt>Method</dt><dd>{methodNames[receipt.method] || receipt.method}</dd>
                            <dt>Booking</dt><dd>{receipt.bookingNo} (ticket {receipt.ticketNo})</dd>
                            <dt>Service</dt><dd>{receipt.serviceName} ({receipt.categoryName})</dd>
                            <dt>Work done</dt><dd>{receipt.workPerformed}</dd>
                            <dt>Provider</dt><dd>{receipt.providerName}</dd>
                            <dt>Customer</dt><dd>{receipt.customerName}, {receipt.customerPhone}</dd>
                            <dt>Address</dt><dd>{receipt.address}</dd>
                        </dl>
                        <p className="receipt-total">Total paid: Rs. {receipt.amount.toLocaleString("en-IN")}</p>
                        <div className="manage-buttons no-print">
                            <button className="primary-button" onClick={() => window.print()}>Print / save as PDF</button>
                            <Link to="/customer-bookings" className="outline-button">Back to My Bookings</Link>
                        </div>
                    </section>
                )}
            </main>
        </>
    );
};

export default CustomerReceipt;
