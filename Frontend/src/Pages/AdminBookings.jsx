import AdminList, { badge, day, money } from "../Components/AdminList.jsx";

// Admin: every booking with search and status filter
const AdminBookings = () => (
    <AdminList
        active="Bookings"
        endpoint="/api/admin/monitor/bookings"
        title="Bookings"
        text="Bookings are created when a customer accepts a quotation."
        statuses={["BOOKED", "ARRIVED", "IN_PROGRESS", "PAYMENT_PENDING", "PAID", "REVIEWED", "CANCELLED"]}
        searchHint="Search booking, ticket, customer, provider"
        columns={[
            { label: "Booking", render: (b) => <b>{b.bookingNo}</b> },
            { label: "Service", render: (b) => b.serviceName },
            { label: "Customer", render: (b) => b.customerName },
            { label: "Provider", render: (b) => b.providerName },
            { label: "Scheduled", render: (b) => day(b.scheduledDate) },
            { label: "Amount", render: (b) => money(b.agreedAmount) },
            { label: "Payment", render: (b) => (b.paymentStatus ? badge(b.paymentStatus) : "-") },
            { label: "Status", render: (b) => badge(b.status) }
        ]}
    />
);

export default AdminBookings;
