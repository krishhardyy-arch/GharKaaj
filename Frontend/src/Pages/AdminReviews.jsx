import AdminList, { day } from "../Components/AdminList.jsx";
import Stars from "../Components/Stars.jsx";
import { apiRequest, showMessage } from "../JS/api.js";

// Admin: reviews, hide a rude or fake review (hidden reviews do not count in the rating)
const AdminReviews = () => {
    let setHidden = async (review, isHidden, reload) => {
        let result = await apiRequest("/api/admin/monitor/reviews/" + review.id + "/visibility", "PATCH", { isHidden: isHidden });
        showMessage(result);
        reload();
    };
    return (
        <AdminList
            active="Reviews"
            endpoint="/api/admin/monitor/reviews"
            title="Reviews"
            text="Hide a review that is rude or not about the service. Hidden reviews do not count in the provider's rating."
            columns={[
                { label: "Booking", render: (r) => <b>{r.bookingNo}</b> },
                { label: "Provider", render: (r) => r.providerName },
                { label: "Customer", render: (r) => r.customerName },
                { label: "Rating", render: (r) => <Stars value={r.rating} /> },
                { label: "Review", render: (r) => r.comment || "-" },
                { label: "Date", render: (r) => day(r.createdAt) },
                {
                    label: "Visibility", render: (r, reload) => r.isHidden
                        ? <button className="small-button accept" onClick={() => setHidden(r, false, reload)}>Show</button>
                        : <button className="small-button danger" onClick={() => setHidden(r, true, reload)}>Hide</button>
                }
            ]}
        />
    );
};

export default AdminReviews;
