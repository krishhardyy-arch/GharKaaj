import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DashboardBase from "../Components/DashboardBase.jsx";
import { apiRequest } from "../JS/api.js";
import "../CSS/providerPages.css";

const CustomerDashboard = () => {
    const [requests, setRequests] = useState(null);

    // the dashboard shows how many requests the customer has in each state
    useEffect(() => {
        let loadRequests = async () => {
            let result = await apiRequest("/api/customer/requests");
            if (result.ok) {
                setRequests(result.data);
            }
        };
        loadRequests();
    }, []);

    let count = (status) => (requests ? requests.filter((request) => request.status === status).length : 0);

    return (
        <DashboardBase
            role="CUSTOMER"
            heading="This is your customer dashboard."
            comingNext={[
                "My Account settings",
                "Cancel a booking before the provider arrives"
            ]}
        >
            {requests && (
                <section className="info-card section-gap">
                    <h2>My service requests</h2>
                    <div className="summary-row">
                        <div className="summary-box"><span>Total</span><b>{requests.length}</b></div>
                        <div className="summary-box"><span>Waiting for provider</span><b>{count("OPEN")}</b></div>
                        <div className="summary-box"><span>Booked</span><b>{count("BOOKED")}</b></div>
                        <div className="summary-box"><span>Cancelled</span><b>{count("CANCELLED")}</b></div>
                    </div>
                    <div className="manage-buttons">
                        <Link to="/customer-new-request" className="primary-button">Create a service request</Link>
                        <Link to="/customer-requests" className="outline-button">My requests</Link>
                        <Link to="/customer-bookings" className="outline-button">My bookings</Link>
                        <Link to="/customer-history" className="outline-button">History</Link>
                    </div>
                </section>
            )}
        </DashboardBase>
    );
};

export default CustomerDashboard;
