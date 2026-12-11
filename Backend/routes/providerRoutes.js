const express = require("express");
const router = express.Router();
const {
    getMyProviderProfile, updateMyDetails, updateMySkills,
    updateMyAreas, updateMyAvailability, resubmitForVerification
} = require("../controllers/providerController");
const { getMatchingRequests, acceptRequest, declineRequest } = require("../controllers/providerRequestController");
const { getMyJobs, withdrawJob } = require("../controllers/providerJobController");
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
router.post("/requests/:id/accept", acceptRequest);
router.post("/requests/:id/decline", declineRequest);
router.get("/jobs", getMyJobs);
router.post("/jobs/:id/withdraw", withdrawJob);

module.exports = router;
