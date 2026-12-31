const express = require("express");
const router = express.Router();
const { createRequest, getMyRequests, getMyRequest, cancelMyRequest, respondToQuotation } = require("../controllers/customerRequestController");
const { getMyBookings, getMyBooking, confirmArrival, payBooking, getReceipt, reviewBooking } = require("../controllers/customerBookingController");
const { getCustomerHistory } = require("../controllers/historyController");
const { verifyToken, allowRoles } = require("../middleware/authMiddleware");

// every route here is only for a logged in customer
router.use(verifyToken, allowRoles("CUSTOMER"));

router.post("/requests", createRequest);
router.get("/requests", getMyRequests);
router.get("/requests/:id", getMyRequest);
router.patch("/requests/:id/cancel", cancelMyRequest);
router.patch("/requests/:id/quotation", respondToQuotation);
router.get("/bookings", getMyBookings);
router.get("/bookings/:id", getMyBooking);
router.patch("/bookings/:id/confirm-arrival", confirmArrival);
router.post("/bookings/:id/pay", payBooking);
router.get("/bookings/:id/receipt", getReceipt);
router.post("/bookings/:id/review", reviewBooking);
router.get("/history", getCustomerHistory);

module.exports = router;
