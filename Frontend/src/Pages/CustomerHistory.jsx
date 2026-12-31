import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import Stars from "../Components/Stars.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import { niceDate } from "../JS/format.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// Customer: finished services (paid / reviewed) and cancelled bookings
const CustomerHistory = () => {
    const [data, setData] = useState(null);
    const [search, setSearch] = useState("");

    useEffect(() => {
        let loadHistory = async () => {
            let result = await apiRequest("/api/customer/history");
            if (result.ok) {
                setData(result.data);
            } else {
                showMessage(result);
            }
        };
        loadHistory();
    }, []);

    let text = search.trim().toLowerCase();
    let shown = data === null ? [] : data.items.filter((item) =>
        item.serviceName.toLowerCase().includes(text) || item.providerName.toLowerCase().includes(text) || item.bookingNo.toLowerCase().includes(text));

    return (
        <>
            <UserNavbar role="CUSTOMER" active="History" />
            <main className="dashboard-main">
                <h1 className="page-title">Service history</h1>
                {data === null && <p>Loading history...</p>}
                {data !== null && (
                    <>
                        <div className="summary-row">
                            <div className="summary-box"><span>Services done</span><b>{data.servicesDone}</b></div>
                            <div className="summary-box"><span>Total paid</span><b>Rs. {data.totalSpent.toLocaleString("en-IN")}</b></div>
                        </div>
                        <section className="manage-card">
                            <div className="table-top">
                                <h2>Past services ({shown.length})</h2>
                                <input type="text" className="search-box" placeholder="Search service, provider or booking no"
                                    aria-label="Search history" value={search} onChange={(e) => setSearch(e.target.value)} />
                            </div>
                            <div className="table-wrap">
                                <table className="manage-table">
                                    <thead>
                                        <tr><th>Booking</th><th>Service</th><th>Provider</th><th>Date</th><th>Amount paid</th><th>Status</th><th>Rating</th><th></th></tr>
                                    </thead>
                                    <tbody>
                                        {shown.map((item) => (
                                            <tr key={item.id}>
                                                <td><b>{item.bookingNo}</b></td>
                                                <td>{item.serviceName}</td>
                                                <td>{item.providerName}</td>
                                                <td>{niceDate(item.scheduledDate)}</td>
                                                <td>{item.paidAmount > 0 ? "Rs. " + item.paidAmount.toLocaleString("en-IN") : "-"}</td>
                                                <td><span className={"badge status-" + item.status.toLowerCase()}>{item.status}</span></td>
                                                <td>{item.rating ? <Stars value={item.rating} /> : "-"}</td>
                                                <td>{item.paidAmount > 0 && <Link to={"/customer-receipt/" + item.id}>Receipt</Link>}</td>
                                            </tr>
                                        ))}
                                        {shown.length === 0 && (
                                            <tr><td colSpan="8" className="empty-row">No finished services yet</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </>
                )}
            </main>
        </>
    );
};

export default CustomerHistory;
