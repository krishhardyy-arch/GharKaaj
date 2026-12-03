const db = require("../config/db");

let isText = (value) => typeof value === "string" && value.trim() !== "";
let toId = (value) => {
    let number = Number(value);
    return Number.isInteger(number) && number > 0 ? number : null;
};
let serverError = (res, error) => {
    console.log(error);
    // unknown column / missing table = the MySQL database is older than the code
    if (error.code === "ER_BAD_FIELD_ERROR" || error.code === "ER_NO_SUCH_TABLE") {
        return res.status(500).json({ message: "Database is out of date: " + error.sqlMessage + ". Run the files in database/migrations." });
    }
    res.status(500).json({ message: "Something went wrong on the server" });
};

// checks name and description sent by the admin, gives back the error message or empty text
let checkNameAndDescription = (name, description, maxName) => {
    if (!isText(name)) {
        return "Name is required";
    }
    if (name.trim().length < 2 || name.trim().length > maxName) {
        return "Name must be between 2 and " + maxName + " characters";
    }
    if (description !== undefined && description !== null && description !== "") {
        if (typeof description !== "string" || description.length > 255) {
            return "Description must be text of 255 characters or less";
        }
    }
    return "";
};

// ---------------- service categories ----------------

const getCategories = async (req, res) => {
    try {
        let [rows] = await db.query(
            `SELECT c.category_id AS id, c.name, c.description, c.is_active AS isActive,
                    COUNT(s.service_id) AS serviceCount
             FROM service_categories c
             LEFT JOIN services s ON s.category_id = c.category_id
             GROUP BY c.category_id, c.name, c.description, c.is_active
             ORDER BY c.name`
        );
        res.json(rows.map((row) => ({ ...row, isActive: row.isActive === 1 })));
    } catch (error) {
        serverError(res, error);
    }
};

const createCategory = async (req, res) => {
    let { name, description } = req.body;
    let problem = checkNameAndDescription(name, description, 80);
    if (problem) {
        return res.status(400).json({ message: problem });
    }

    try {
        let [result] = await db.query(
            "INSERT INTO service_categories (name, description) VALUES (?, ?)",
            [name.trim(), description ? description.trim() : null]
        );
        res.status(201).json({ message: "Category added successfully", id: result.insertId });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "A category with this name already exists" });
        }
        serverError(res, error);
    }
};

const updateCategory = async (req, res) => {
    let id = toId(req.params.id);
    let { name, description, isActive } = req.body;
    if (id === null) {
        return res.status(400).json({ message: "Invalid category id" });
    }
    let problem = checkNameAndDescription(name, description, 80);
    if (problem) {
        return res.status(400).json({ message: problem });
    }
    if (typeof isActive !== "boolean") {
        return res.status(400).json({ message: "isActive must be true or false" });
    }

    try {
        let [found] = await db.query("SELECT category_id FROM service_categories WHERE category_id = ?", [id]);
        if (found.length === 0) {
            return res.status(404).json({ message: "Category not found" });
        }
        await db.query(
            "UPDATE service_categories SET name = ?, description = ?, is_active = ? WHERE category_id = ?",
            [name.trim(), description ? description.trim() : null, isActive, id]
        );
        res.json({ message: "Category updated successfully" });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "A category with this name already exists" });
        }
        serverError(res, error);
    }
};

const deleteCategory = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid category id" });
    }

    try {
        let [found] = await db.query("SELECT category_id FROM service_categories WHERE category_id = ?", [id]);
        if (found.length === 0) {
            return res.status(404).json({ message: "Category not found" });
        }
        // a category with services cannot be deleted, it can only be deactivated
        let [services] = await db.query("SELECT COUNT(*) AS total FROM services WHERE category_id = ?", [id]);
        if (services[0].total > 0) {
            return res.status(409).json({ message: "This category still has services. Deactivate it instead of deleting" });
        }
        await db.query("DELETE FROM service_categories WHERE category_id = ?", [id]);
        res.json({ message: "Category deleted successfully" });
    } catch (error) {
        serverError(res, error);
    }
};

// ---------------- services ----------------

const getServices = async (req, res) => {
    try {
        // usageCount tells how many provider skills and requests use this service
        let [rows] = await db.query(
            `SELECT s.service_id AS id, s.name, s.description, s.is_active AS isActive,
                    s.category_id AS categoryId, c.name AS categoryName,
                    (SELECT COUNT(*) FROM provider_skills ps WHERE ps.service_id = s.service_id)
                    + (SELECT COUNT(*) FROM service_requests r WHERE r.service_id = s.service_id) AS usageCount
             FROM services s
             JOIN service_categories c ON c.category_id = s.category_id
             ORDER BY c.name, s.name`
        );
        res.json(rows.map((row) => ({ ...row, isActive: row.isActive === 1 })));
    } catch (error) {
        serverError(res, error);
    }
};

const createService = async (req, res) => {
    let { categoryId, name, description } = req.body;
    let problem = checkNameAndDescription(name, description, 100);
    if (problem) {
        return res.status(400).json({ message: problem });
    }
    let category = toId(categoryId);
    if (category === null) {
        return res.status(400).json({ message: "Please choose a category" });
    }

    try {
        let [found] = await db.query("SELECT category_id FROM service_categories WHERE category_id = ?", [category]);
        if (found.length === 0) {
            return res.status(400).json({ message: "Please choose a valid category" });
        }
        let [result] = await db.query(
            "INSERT INTO services (category_id, name, description) VALUES (?, ?, ?)",
            [category, name.trim(), description ? description.trim() : null]
        );
        res.status(201).json({ message: "Service added successfully", id: result.insertId });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "This category already has a service with this name" });
        }
        serverError(res, error);
    }
};

const updateService = async (req, res) => {
    let id = toId(req.params.id);
    let { categoryId, name, description, isActive } = req.body;
    if (id === null) {
        return res.status(400).json({ message: "Invalid service id" });
    }
    let problem = checkNameAndDescription(name, description, 100);
    if (problem) {
        return res.status(400).json({ message: problem });
    }
    let category = toId(categoryId);
    if (category === null) {
        return res.status(400).json({ message: "Please choose a category" });
    }
    if (typeof isActive !== "boolean") {
        return res.status(400).json({ message: "isActive must be true or false" });
    }

    try {
        let [found] = await db.query("SELECT service_id FROM services WHERE service_id = ?", [id]);
        if (found.length === 0) {
            return res.status(404).json({ message: "Service not found" });
        }
        let [categoryFound] = await db.query("SELECT category_id FROM service_categories WHERE category_id = ?", [category]);
        if (categoryFound.length === 0) {
            return res.status(400).json({ message: "Please choose a valid category" });
        }
        await db.query(
            "UPDATE services SET category_id = ?, name = ?, description = ?, is_active = ? WHERE service_id = ?",
            [category, name.trim(), description ? description.trim() : null, isActive, id]
        );
        res.json({ message: "Service updated successfully" });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "This category already has a service with this name" });
        }
        serverError(res, error);
    }
};

const deleteService = async (req, res) => {
    let id = toId(req.params.id);
    if (id === null) {
        return res.status(400).json({ message: "Invalid service id" });
    }

    try {
        let [found] = await db.query("SELECT service_id FROM services WHERE service_id = ?", [id]);
        if (found.length === 0) {
            return res.status(404).json({ message: "Service not found" });
        }
        // a service that providers or customers already use cannot be deleted, only deactivated
        let [used] = await db.query(
            `SELECT (SELECT COUNT(*) FROM provider_skills WHERE service_id = ?)
                  + (SELECT COUNT(*) FROM service_requests WHERE service_id = ?) AS total`,
            [id, id]
        );
        if (used[0].total > 0) {
            return res.status(409).json({ message: "This service is already used by providers or requests. Deactivate it instead of deleting" });
        }
        await db.query("DELETE FROM services WHERE service_id = ?", [id]);
        res.json({ message: "Service deleted successfully" });
    } catch (error) {
        serverError(res, error);
    }
};

// ---------------- read only lists for every logged in user ----------------

// only active services inside active categories are shown outside the admin pages
const getActiveServices = async (req, res) => {
    try {
        let [rows] = await db.query(
            `SELECT s.service_id AS id, s.name, s.category_id AS categoryId, c.name AS categoryName
             FROM services s
             JOIN service_categories c ON c.category_id = s.category_id
             WHERE s.is_active = TRUE AND c.is_active = TRUE
             ORDER BY c.name, s.name`
        );
        res.json(rows);
    } catch (error) {
        serverError(res, error);
    }
};

const getActiveAreas = async (req, res) => {
    try {
        let [rows] = await db.query(
            `SELECT area_id AS id, city, area_name AS areaName
             FROM service_areas
             WHERE is_active = TRUE
             ORDER BY city, area_name`
        );
        res.json(rows);
    } catch (error) {
        serverError(res, error);
    }
};

module.exports = {
    getCategories, createCategory, updateCategory, deleteCategory,
    getServices, createService, updateService, deleteService,
    getActiveServices, getActiveAreas
};
