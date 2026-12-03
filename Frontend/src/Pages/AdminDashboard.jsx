import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DashboardBase from "../Components/DashboardBase.jsx";
import { apiRequest } from "../JS/api.js";
import "../CSS/providerPages.css";

const AdminDashboard = () => {
    const [counts, setCounts] = useState(null);

    // number of providers in each verification status
    useEffect(() => {
        let loadCounts = async () => {
            let result = await apiRequest("/api/admin/providers");
            if (result.ok) {
                setCounts(result.data.counts);
            }
        };
        loadCounts();
    }, []);

    return (
        <DashboardBase
            role="ADMIN"
            heading="This is the admin dashboard."
            comingNext={[
                "Monitor requests, bookings and payments",
                "Manage users"
            ]}
        >
            {counts && (
                <section className="info-card section-gap">
                    <h2>Providers</h2>
                    <div className="summary-row">
                        <div className="summary-box"><span>Waiting for approval</span><b>{counts.PENDING}</b></div>
                        <div className="summary-box"><span>Approved</span><b>{counts.APPROVED}</b></div>
                        <div className="summary-box"><span>Rejected</span><b>{counts.REJECTED}</b></div>
                    </div>
                    <Link to="/admin-providers" className="primary-button">Verify providers</Link>
                </section>
            )}
        </DashboardBase>
    );
};

export default AdminDashboard;
