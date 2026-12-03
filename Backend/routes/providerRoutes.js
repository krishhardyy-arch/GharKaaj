const express = require("express");
const router = express.Router();
const {
    getMyProviderProfile, updateMyDetails, updateMySkills,
    updateMyAreas, updateMyAvailability, resubmitForVerification
} = require("../controllers/providerController");
const { getMatchingRequests } = require("../controllers/providerRequestController");
const { verifyToken, allowRoles } = require("../middleware/authMiddleware");

// every route here is only for a logged in provider
router.use(verifyToken, allowRoles("PROVIDER"));

router.get("/profile", getMyProviderProfile);
router.put("/profile", updateMyDetails);
router.put("/skills", updateMySkills);
router.put("/areas", updateMyAreas);
router.put("/availability", updateMyAvailability);
router.post("/resubmit", resubmitForVerification);
router.get("/requests", getMatchingRequests);

module.exports = router;
