import { useState, useEffect } from "react";
import UserNavbar from "../Components/UserNavbar.jsx";
import Stars, { RatingText } from "../Components/Stars.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// Provider: reviews written by customers after paid jobs
const ProviderReviews = () => {
    const [data, setData] = useState(null);

    useEffect(() => {
        let loadReviews = async () => {
            let result = await apiRequest("/api/provider/reviews");
            if (result.ok) {
                setData(result.data);
            } else {
                showMessage(result);
            }
        };
        loadReviews();
    }, []);

    return (
        <>
            <UserNavbar role="PROVIDER" active="Reviews" />
            <main className="dashboard-main">
                <h1 className="page-title">My reviews</h1>
                {data === null && <p>Loading reviews...</p>}
                {data !== null && (
                    <>
                        <p className="page-text">Average rating: <RatingText rating={data.averageRating} count={data.reviewCount} /></p>
                        <section className="manage-card">
                            {data.reviews.length === 0 && <p className="empty-row">No reviews yet. Customers can review you after they pay.</p>}
                            {data.reviews.map((review) => (
                                <div className="review-card" key={review.id}>
                                    <Stars value={review.rating} /> <b>{review.rating} / 5</b>
                                    {review.isHidden && <span className="badge status-cancelled"> hidden by admin</span>}
                                    <p>{review.comment || <span className="small-text">No comment</span>}</p>
                                    <p className="review-meta">{review.customerName} · {review.serviceName} · {review.bookingNo} · {new Date(review.createdAt).toLocaleDateString("en-GB")}</p>
                                </div>
                            ))}
                        </section>
                    </>
                )}
            </main>
        </>
    );
};

export default ProviderReviews;
