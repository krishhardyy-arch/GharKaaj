const express = require("express");
const router = express.Router();
const {
    getCategories, createCategory, updateCategory, deleteCategory,
    getServices, createService, updateService, deleteService
} = require("../controllers/catalogueController");
const { verifyToken, allowRoles } = require("../middleware/authMiddleware");

// every route here is only for the admin
router.use(verifyToken, allowRoles("ADMIN"));

router.get("/categories", getCategories);
router.post("/categories", createCategory);
router.put("/categories/:id", updateCategory);
router.delete("/categories/:id", deleteCategory);

router.get("/services", getServices);
router.post("/services", createService);
router.put("/services/:id", updateService);
router.delete("/services/:id", deleteService);

module.exports = router;
