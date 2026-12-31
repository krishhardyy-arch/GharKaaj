import { Link, useNavigate } from "react-router-dom";
import { clearLogin } from "../JS/auth.js";
import logo from "../Assets/images/gharkaaj-logo.png";

// menu of the admin, items with a path are ready, the others are coming later
const adminLinks = [
    { name: "Dashboard", path: "/admin-dashboard" },
    { name: "Providers", path: "/admin-providers" },
    { name: "Users", path: "/admin-users" },
    { name: "Categories", path: "/admin-categories" },
    { name: "Services", path: "/admin-services" },
    { name: "Requests", path: "/admin-requests" },
    { name: "Bookings", path: "/admin-bookings" },
    { name: "Payments", path: "/admin-payments" },
    { name: "Reviews", path: "/admin-reviews" }
];
const icons = {
    Dashboard: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    Providers: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
    Users: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 9a3 3 0 010 6",
    Categories: "M4 6h16M4 12h16M4 18h16",
    Services: "M14 6l4 4-8 8H6v-4zM13 7l4 4",
    Requests: "M6 3h9l4 4v14H6zM9 12h7M9 16h7",
    Bookings: "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4",
    Payments: "M3 6h18v12H3zM3 10h18",
    Reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    Logout: "M9 4H4v16h5M16 8l4 4-4 4M20 12H9"
};

// active is the name of the page that is open now, for example "Categories"
const AdminSidebar = ({ active }) => {
    const navigate = useNavigate();

    let logout = () => {
        clearLogin();
        navigate("/login");
    };

    return (
        <aside className="sidebar">
            <img src={logo} alt="GharKaaj" />
            {adminLinks.map((item) => {
                let picture = <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[item.name]} /></svg>;
                if (item.path === null) {
                    return <div key={item.name} className="sidebar-item soon" title="Coming soon">{picture}{item.name}</div>;
                }
                return (
                    <Link key={item.name} to={item.path} className={item.name === active ? "sidebar-item active" : "sidebar-item"}>
                        {picture}{item.name}
                    </Link>
                );
            })}
            <button className="sidebar-item sidebar-logout" onClick={logout}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons.Logout} /></svg>
                Logout
            </button>
        </aside>
    );
};

export default AdminSidebar;
