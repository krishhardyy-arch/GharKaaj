const express = require("express");
const router = express.Router();
const { getProviders, getProviderDetails, decideVerification } = require("../controllers/adminProviderController");
const { verifyToken, allowRoles } = require("../middleware/authMiddleware");

// provider verification is only for the admin
router.use(verifyToken, allowRoles("ADMIN"));

router.get("/", getProviders);
router.get("/:id", getProviderDetails);
router.patch("/:id/verification", decideVerification);

module.exports = router;
