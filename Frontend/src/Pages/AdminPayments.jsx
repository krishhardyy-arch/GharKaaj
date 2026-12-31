import AdminList, { badge, day, money } from "../Components/AdminList.jsx";

// Admin: payments (simulated) with totals
const AdminPayments = () => (
    <AdminList
        active="Payments"
        endpoint="/api/admin/monitor/payments"
        title="Payments"
        text="Payments are requested after the service is completed. All payments are simulated (test mode)."
        statuses={["PENDING", "PAID"]}
        pick={(data) => data.payments}
        extra={(data) => (
            <div className="summary-row">
                <div className="summary-box"><span>Total paid</span><b>{money(data.totalPaid)}</b></div>
                <div className="summary-box"><span>Paid payments</span><b>{data.paidCount}</b></div>
                <div className="summary-box"><span>Waiting for payment</span><b>{data.pendingCount}</b></div>
            </div>
        )}
        columns={[
            { label: "Booking", render: (p) => <b>{p.bookingNo}</b> },
            { label: "Customer", render: (p) => p.customerName },
            { label: "Provider", render: (p) => p.providerName },
            { label: "Amount", render: (p) => money(p.amount) },
            { label: "Method", render: (p) => p.method || "-" },
            { label: "Reference", render: (p) => p.transactionRef || "-" },
            { label: "Paid on", render: (p) => day(p.paidAt) },
            { label: "Status", render: (p) => badge(p.status) }
        ]}
    />
);

export default AdminPayments;
