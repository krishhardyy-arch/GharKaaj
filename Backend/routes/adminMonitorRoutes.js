const express = require("express");
const router = express.Router();
const {
    getUsers, changeUserStatus, getRequests, getBookings, getPayments, getReviews, setReviewVisibility
} = require("../controllers/adminMonitorController");
const { verifyToken, allowRoles } = require("../middleware/authMiddleware");

// admin only
router.use(verifyToken, allowRoles("ADMIN"));

router.get("/users", getUsers);
router.patch("/users/:id/status", changeUserStatus);
router.get("/requests", getRequests);
router.get("/bookings", getBookings);
router.get("/payments", getPayments);
router.get("/reviews", getReviews);
router.patch("/reviews/:id/visibility", setReviewVisibility);

module.exports = router;
