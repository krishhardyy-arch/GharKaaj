import AdminList, { badge, day } from "../Components/AdminList.jsx";

// Admin: every service request with search and status filter
const AdminRequests = () => (
    <AdminList
        active="Requests"
        endpoint="/api/admin/monitor/requests"
        title="Service requests"
        text="All requests created by customers."
        statuses={["OPEN", "ACCEPTED", "QUOTE_SUBMITTED", "BOOKED", "CANCELLED"]}
        searchHint="Search ticket, customer, service or area"
        columns={[
            { label: "Ticket", render: (r) => <b>{r.ticketNo}</b> },
            { label: "Customer", render: (r) => r.customerName },
            { label: "Service", render: (r) => r.serviceName },
            { label: "Area", render: (r) => r.areaName },
            { label: "Preferred date", render: (r) => day(r.preferredDate) },
            { label: "Priority", render: (r) => <span className={"badge priority-" + r.priority.toLowerCase()}>{r.priority}</span> },
            { label: "Provider", render: (r) => r.providerName || "-" },
            { label: "Status", render: (r) => badge(r.status) },
            { label: "Created", render: (r) => day(r.createdAt) }
        ]}
    />
);

export default AdminRequests;
