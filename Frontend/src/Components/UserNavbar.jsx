import { Link, useNavigate } from "react-router-dom";
import { clearLogin, getUser, getDashboardPath } from "../JS/auth.js";
import logo from "../Assets/images/gharkaaj-logo.png";

// top menu for customer and provider pages (admin uses AdminSidebar instead)
// path: null means the page is not built yet, it is shown but cannot be clicked
const navLinks = {
    CUSTOMER: [
        { name: "Dashboard", path: "/customer-dashboard" },
        { name: "My Requests", path: "/customer-requests" },
        { name: "My Bookings", path: "/customer-bookings" },
        { name: "History", path: null }
    ],
    PROVIDER: [
        { name: "Dashboard", path: "/provider-dashboard" },
        { name: "New Requests", path: "/provider-requests" },
        { name: "My Jobs", path: "/provider-jobs" },
        { name: "My Profile", path: "/provider-profile" }
    ]
};

// role: CUSTOMER or PROVIDER, active: name of the open page, name: first name shown on the right
const UserNavbar = ({ role, active, name }) => {
    const navigate = useNavigate();

    let logout = () => {
        clearLogin();
        navigate("/login");
    };

    let savedUser = getUser();
    let firstName = name || (savedUser && savedUser.fullName ? savedUser.fullName.split(" ")[0] : "Profile");

    return (
        <header>
            <nav>
                <div className="nav-bar">
                    <div className="brand">
                        <Link to={getDashboardPath(role)}><img src={logo} alt="GharKaaj" /></Link>
                    </div>
                    <ul className="nav-pages-links">
                        {navLinks[role].map((item) => (
                            item.path
                                ? <li key={item.name}><Link to={item.path} className={item.name === active ? "active" : ""}>{item.name}</Link></li>
                                : <li key={item.name}><span className="soon" title="Coming soon">{item.name}</span></li>
                        ))}
                    </ul>
                    <div className="nav-right">
                        <button className="bell-button" title="Notifications (coming soon)" aria-label="Notifications">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#102F35" strokeWidth="2">
                                <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" />
                            </svg>
                        </button>
                        <details className="profile-menu">
                            <summary>{firstName}</summary>
                            <div className="menu">
                                {role === "PROVIDER"
                                    ? <Link to="/provider-profile">My profile</Link>
                                    : <div>My profile</div>}
                                <button onClick={logout}>Logout</button>
                            </div>
                        </details>
                    </div>
                </div>
            </nav>
        </header>
    );
};

export default UserNavbar;
