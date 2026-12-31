import AdminList, { badge, day } from "../Components/AdminList.jsx";
import { apiRequest, showMessage } from "../JS/api.js";

// Admin: all users, search, filter by role / status, suspend and activate
const AdminUsers = () => {
    let changeStatus = async (user, status, reload) => {
        let question = status === "SUSPENDED"
            ? "Suspend " + user.fullName + "? They will not be able to log in."
            : "Activate " + user.fullName + " again?";
        if (!window.confirm(question)) {
            return;
        }
        let result = await apiRequest("/api/admin/monitor/users/" + user.id + "/status", "PATCH", { status: status });
        showMessage(result);
        reload();
    };

    return (
        <AdminList
            active="Users"
            endpoint="/api/admin/monitor/users"
            title="Users"
            text="Customers, providers and admins. A suspended user cannot log in."
            statuses={["ACTIVE", "SUSPENDED"]}
            extraFilter={{ name: "role", label: "roles", options: ["CUSTOMER", "PROVIDER", "ADMIN"] }}
            searchHint="Search name, email or phone"
            columns={[
                { label: "Name", render: (u) => <b>{u.fullName}</b> },
                { label: "Email", render: (u) => u.email },
                { label: "Phone", render: (u) => u.phone },
                { label: "Role", render: (u) => u.role + (u.verificationStatus ? " (" + u.verificationStatus.toLowerCase() + ")" : "") },
                { label: "Joined", render: (u) => day(u.createdAt) },
                { label: "Status", render: (u) => badge(u.status) },
                {
                    label: "Action", render: (u, reload) => u.role === "ADMIN" ? "-" : u.status === "ACTIVE"
                        ? <button className="small-button danger" onClick={() => changeStatus(u, "SUSPENDED", reload)}>Suspend</button>
                        : <button className="small-button accept" onClick={() => changeStatus(u, "ACTIVE", reload)}>Activate</button>
                }
            ]}
        />
    );
};

export default AdminUsers;
