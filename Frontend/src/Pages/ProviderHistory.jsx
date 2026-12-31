import { useState, useEffect } from "react";
import UserNavbar from "../Components/UserNavbar.jsx";
import Stars from "../Components/Stars.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import { niceDate } from "../JS/format.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// Provider: finished jobs with earnings and ratings
const ProviderHistory = () => {
    const [data, setData] = useState(null);
    const [search, setSearch] = useState("");

    useEffect(() => {
        let loadHistory = async () => {
            let result = await apiRequest("/api/provider/history");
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
        item.serviceName.toLowerCase().includes(text) || item.customerName.toLowerCase().includes(text) || item.bookingNo.toLowerCase().includes(text));

    return (
        <>
            <UserNavbar role="PROVIDER" active="History" />
            <main className="dashboard-main">
                <h1 className="page-title">Job history</h1>
                {data === null && <p>Loading history...</p>}
                {data !== null && (
                    <>
                        <div className="summary-row">
                            <div className="summary-box"><span>Jobs done</span><b>{data.jobsDone}</b></div>
                            <div className="summary-box"><span>Total earned</span><b>Rs. {data.totalEarned.toLocaleString("en-IN")}</b></div>
                            <div className="summary-box"><span>Average rating</span><b>{data.averageRating === null ? "-" : data.averageRating + " / 5"}</b></div>
                        </div>
                        <section className="manage-card">
                            <div className="table-top">
                                <h2>Completed jobs ({shown.length})</h2>
                                <input type="text" className="search-box" placeholder="Search service, customer or booking no"
                                    aria-label="Search jobs" value={search} onChange={(e) => setSearch(e.target.value)} />
                            </div>
                            <div className="table-wrap">
                                <table className="manage-table">
                                    <thead>
                                        <tr><th>Booking</th><th>Service</th><th>Customer</th><th>Area</th><th>Date</th><th>Earned</th><th>Rating</th><th>Review</th></tr>
                                    </thead>
                                    <tbody>
                                        {shown.map((item) => (
                                            <tr key={item.id}>
                                                <td><b>{item.bookingNo}</b></td>
                                                <td>{item.serviceName}</td>
                                                <td>{item.customerName}</td>
                                                <td>{item.areaName}</td>
                                                <td>{niceDate(item.scheduledDate)}</td>
                                                <td>{item.paidAmount > 0 ? "Rs. " + item.paidAmount.toLocaleString("en-IN") : "-"}</td>
                                                <td>{item.rating ? <Stars value={item.rating} /> : "-"}</td>
                                                <td>{item.reviewComment || "-"}</td>
                                            </tr>
                                        ))}
                                        {shown.length === 0 && (
                                            <tr><td colSpan="8" className="empty-row">No completed jobs yet</td></tr>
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

export default ProviderHistory;
