// SQL pieces for a provider's average rating. Hidden reviews (admin moderation) are not counted.
// A review belongs to a booking; the provider of the booking is the provider of its quotation.
// Use: ratingSelect("p.provider_id") inside a SELECT list.
const ratingSelect = (providerColumn) => `
    (SELECT AVG(rv.rating) FROM reviews rv
       JOIN bookings rb ON rb.booking_id = rv.booking_id
       JOIN quotations rq ON rq.quotation_id = rb.quotation_id
      WHERE rq.provider_id = ${providerColumn} AND rv.is_hidden = FALSE) AS providerAvgRating,
    (SELECT COUNT(*) FROM reviews rv
       JOIN bookings rb ON rb.booking_id = rv.booking_id
       JOIN quotations rq ON rq.quotation_id = rb.quotation_id
      WHERE rq.provider_id = ${providerColumn} AND rv.is_hidden = FALSE) AS providerReviewCount`;

// mysql2 gives AVG() as text like "4.5000": turn it into a number with 1 decimal, or null when there are no reviews
const toRating = (value) => (value === null || value === undefined ? null : Math.round(Number(value) * 10) / 10);

module.exports = { ratingSelect, toRating };
