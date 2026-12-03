import { useState, useEffect } from "react";
import AdminSidebar from "../Components/AdminSidebar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";

const AdminCategories = () => {
    const [categories, setCategories] = useState([]);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [search, setSearch] = useState("");

    let loadCategories = async () => {
        let result = await apiRequest("/api/admin/categories");
        if (result.ok) {
            setCategories(result.data);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        loadCategories();
    }, []);

    let clearForm = () => {
        setName("");
        setDescription("");
        setEditingId(null);
    };

    // fills the form with the category, so it can be changed
    let startEdit = (category) => {
        setEditingId(category.id);
        setName(category.name);
        setDescription(category.description || "");
    };

    let saveCategory = async (event) => {
        event.preventDefault();

        if (name.trim().length < 2) {
            alert("Category name must be at least 2 characters");
            return;
        }

        let result;
        if (editingId === null) {
            result = await apiRequest("/api/admin/categories", "POST", { name: name, description: description });
        } else {
            let oldCategory = categories.find((category) => category.id === editingId);
            result = await apiRequest("/api/admin/categories/" + editingId, "PUT",
                { name: name, description: description, isActive: oldCategory.isActive });
        }

        showMessage(result);
        if (result.ok) {
            clearForm();
            loadCategories();
        }
    };

    // active category is shown to customers, inactive one is hidden
    let toggleActive = async (category) => {
        let result = await apiRequest("/api/admin/categories/" + category.id, "PUT", {
            name: category.name,
            description: category.description,
            isActive: !category.isActive
        });
        if (result.ok) {
            loadCategories();
        } else {
            showMessage(result);
        }
    };

    let deleteCategory = async (category) => {
        if (!window.confirm("Delete the category " + category.name + "?")) {
            return;
        }
        let result = await apiRequest("/api/admin/categories/" + category.id, "DELETE");
        showMessage(result);
        if (result.ok) {
            loadCategories();
        }
    };

    let shownCategories = categories.filter((category) =>
        category.name.toLowerCase().includes(search.trim().toLowerCase()));

    return (
        <div className="admin-layout">
            <AdminSidebar active="Categories" />
            <main className="admin-content">
                <h1 className="page-title">Service categories</h1>
                <p className="page-text">Categories group the services, for example Appliance Repair or Plumbing.</p>

                <section className="manage-card">
                    <h2>{editingId === null ? "Add a category" : "Edit the category"}</h2>
                    <form onSubmit={saveCategory}>
                        <div className="manage-form">
                            <div className="form-field">
                                <label htmlFor="category-name">Name <span className="required">*</span></label>
                                <input type="text" id="category-name" placeholder="Example: Painting"
                                    value={name} onChange={(e) => setName(e.target.value)} />
                            </div>
                            <div className="form-field">
                                <label htmlFor="category-description">Description</label>
                                <input type="text" id="category-description" placeholder="Short description (optional)"
                                    value={description} onChange={(e) => setDescription(e.target.value)} />
                            </div>
                        </div>
                        <div className="manage-buttons">
                            <button type="submit" className="primary-button">{editingId === null ? "Add category" : "Save changes"}</button>
                            {editingId !== null && <button type="button" className="outline-button" onClick={clearForm}>Cancel</button>}
                        </div>
                    </form>
                </section>

                <section className="manage-card">
                    <div className="table-top">
                        <h2>All categories ({shownCategories.length})</h2>
                        <input type="text" className="search-box" placeholder="Search category by name" aria-label="Search category"
                            value={search} onChange={(e) => setSearch(e.target.value)} />
                    </div>
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Description</th>
                                    <th>Services</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {shownCategories.map((category) => (
                                    <tr key={category.id}>
                                        <td><b>{category.name}</b></td>
                                        <td>{category.description}</td>
                                        <td>{category.serviceCount}</td>
                                        <td>
                                            <span className={category.isActive ? "badge badge-on" : "badge badge-off"}>
                                                {category.isActive ? "Active" : "Inactive"}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="row-buttons">
                                                <button className="small-button" onClick={() => startEdit(category)}>Edit</button>
                                                <button className="small-button" onClick={() => toggleActive(category)}>
                                                    {category.isActive ? "Deactivate" : "Activate"}
                                                </button>
                                                <button className="small-button danger" onClick={() => deleteCategory(category)}>Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {shownCategories.length === 0 && (
                                    <tr><td colSpan="5" className="empty-row">No categories found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default AdminCategories;
