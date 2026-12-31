// Shows 1 to 5 stars. With onChange it becomes clickable (used in the review form).
const Stars = ({ value, onChange }) => {
    return (
        <span className={onChange ? "stars clickable" : "stars"} aria-label={value + " out of 5 stars"}>
            {[1, 2, 3, 4, 5].map((number) => (
                onChange
                    ? <button type="button" key={number} className={number <= value ? "star on" : "star"}
                        onClick={() => onChange(number)} aria-label={number + " stars"}>★</button>
                    : <span key={number} className={number <= Math.round(value) ? "star on" : "star"}>★</span>
            ))}
        </span>
    );
};

// "★ 4.5 (3 reviews)" or "New provider (no reviews yet)"
export const RatingText = ({ rating, count }) => {
    if (rating === null || rating === undefined || count === 0) {
        return <span className="small-text">New provider (no reviews yet)</span>;
    }
    return <span className="rating-text"><Stars value={rating} /> {rating} ({count} review{count > 1 ? "s" : ""})</span>;
};

export default Stars;
