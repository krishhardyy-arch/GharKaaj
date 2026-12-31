import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DashboardBase from "../Components/DashboardBase.jsx";
import { apiRequest } from "../JS/api.js";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";
import { RatingText } from "../Components/Stars.jsx";

const ProviderDashboard = () => {
    const [profile, setProfile] = useState(null);

    // the dashboard shows a short summary of the profile, the full form is on the My Profile page
    useEffect(() => {
        let loadProfile = async () => {
            let result = await apiRequest("/api/provider/profile");
            if (result.ok) {
                setProfile(result.data);
            }
        };
        loadProfile();
    }, []);

    return (
        <DashboardBase
            role="PROVIDER"
            heading="This is your service provider dashboard."
            comingNext={[
                "Admin monitoring and statistics (admin)",
                "My Account settings"
            ]}
        >
            {profile && (
                <section className="info-card section-gap">
                    <h2>My profile</h2>
                    <div className="summary-row">
                        <div className="summary-box"><span>Skills</span><b>{profile.skills.length}</b></div>
                        <div className="summary-box"><span>Service areas</span><b>{profile.areas.length}</b></div>
                        <div className="summary-box"><span>Working times</span><b>{profile.availability.length}</b></div>
                        <div className="summary-box"><span>New requests</span><b>{profile.isAcceptingRequests ? "On" : "Off"}</b></div>
                    </div>
                    <p>Your rating: <RatingText rating={profile.averageRating} count={profile.reviewCount} /></p>
                    {(profile.skills.length === 0 || profile.areas.length === 0) && (
                        <p className="warning-text">Add your skills and service areas so the admin can approve your account.</p>
                    )}
                    <div className="manage-buttons">
                        <Link to="/provider-requests" className="primary-button">See new requests</Link>
                        <Link to="/provider-jobs" className="outline-button">My jobs</Link>
                        <Link to="/provider-profile" className="outline-button">Edit my profile</Link>
                    </div>
                </section>
            )}
        </DashboardBase>
    );
};

export default ProviderDashboard;
