const express = require("express");
const router = express.Router();
const { getActiveServices, getActiveAreas } = require("../controllers/catalogueController");
const { verifyToken } = require("../middleware/authMiddleware");

// any logged in user (customer, provider or admin) can read the active services and areas
// provider uses them to choose skills and areas, customer will use them in the request form
router.use(verifyToken);

router.get("/services", getActiveServices);
router.get("/areas", getActiveAreas);

module.exports = router;
