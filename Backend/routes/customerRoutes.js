const express = require("express");
const router = express.Router();
const { createRequest, getMyRequests, getMyRequest, cancelMyRequest } = require("../controllers/customerRequestController");
const { verifyToken, allowRoles } = require("../middleware/authMiddleware");

// every route here is only for a logged in customer
router.use(verifyToken, allowRoles("CUSTOMER"));

router.post("/requests", createRequest);
router.get("/requests", getMyRequests);
router.get("/requests/:id", getMyRequest);
router.patch("/requests/:id/cancel", cancelMyRequest);

module.exports = router;
