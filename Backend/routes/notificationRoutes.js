const express = require("express");
const router = express.Router();
const { getMyNotifications, markRead, markAllRead } = require("../controllers/notificationController");
const { verifyToken } = require("../middleware/authMiddleware");

// any logged in user, only their own notifications
router.use(verifyToken);

router.get("/", getMyNotifications);
router.patch("/read-all", markAllRead);
router.patch("/:id/read", markRead);

module.exports = router;
