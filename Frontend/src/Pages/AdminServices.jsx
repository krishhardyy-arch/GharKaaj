import { useState, useEffect } from "react";
import AdminSidebar from "../Components/AdminSidebar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";

const AdminServices = () => {
    const [services, setServices] = useState([]);
    const [categories, setCategories] = useState([]);
    const [categoryId, setCategoryId] = useState("");
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [search, setSearch] = useState("");
    const [filterCategory, setFilterCategory] = useState("");

    let loadData = async () => {
        let serviceResult = await apiRequest("/api/admin/services");
        if (!serviceResult.ok) {
            showMessage(serviceResult);
            return;
        }
        let categoryResult = await apiRequest("/api/admin/categories");
        if (!categoryResult.ok) {
            showMessage(categoryResult);
            return;
        }
        setServices(serviceResult.data);
        setCategories(categoryResult.data);
    };

    useEffect(() => {
        loadData();
    }, []);

    let clearForm = () => {
        setCategoryId("");
        setName("");
        setDescription("");
        setEditingId(null);
    };

    let startEdit = (service) => {
        setEditingId(service.id);
        setCategoryId(String(service.categoryId));
        setName(service.name);
        setDescription(service.description || "");
    };

    let saveService = async (event) => {
        event.preventDefault();

        if (categoryId === "") {
            alert("Please choose a category");
            return;
        }
        if (name.trim().length < 2) {
            alert("Service name must be at least 2 characters");
            return;
        }

        let result;
        if (editingId === null) {
            result = await apiRequest("/api/admin/services", "POST",
                { categoryId: Number(categoryId), name: name, description: description });
        } else {
            let oldService = services.find((service) => service.id === editingId);
            result = await apiRequest("/api/admin/services/" + editingId, "PUT",
                { categoryId: Number(categoryId), name: name, description: description, isActive: oldService.isActive });
        }

        showMessage(result);
        if (result.ok) {
            clearForm();
            loadData();
        }
    };

    let toggleActive = async (service) => {
        let result = await apiRequest("/api/admin/services/" + service.id, "PUT", {
            categoryId: service.categoryId,
            name: service.name,
            description: service.description,
            isActive: !service.isActive
        });
        if (result.ok) {
            loadData();
        } else {
            showMessage(result);
        }
    };

    let deleteService = async (service) => {
        if (!window.confirm("Delete the service " + service.name + "?")) {
            return;
        }
        let result = await apiRequest("/api/admin/services/" + service.id, "DELETE");
        showMessage(result);
        if (result.ok) {
            loadData();
        }
    };

    let shownServices = services.filter((service) =>
        service.name.toLowerCase().includes(search.trim().toLowerCase()) &&
        (filterCategory === "" || String(service.categoryId) === filterCategory));

    return (
        <div className="admin-layout">
            <AdminSidebar active="Services" />
            <main className="admin-content">
                <h1 className="page-title">Services</h1>
                <p className="page-text">Services are the problem types a customer can choose, for example Refrigerator Repair.</p>

                <section className="manage-card">
                    <h2>{editingId === null ? "Add a service" : "Edit the service"}</h2>
                    <form onSubmit={saveService}>
                        <div className="manage-form">
                            <div className="form-field">
                                <label htmlFor="service-category">Category <span className="required">*</span></label>
                                <select id="service-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                                    <option value="">Choose a category</option>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>{category.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-field">
                                <label htmlFor="service-name">Service name <span className="required">*</span></label>
                                <input type="text" id="service-name" placeholder="Example: Refrigerator Repair"
                                    value={name} onChange={(e) => setName(e.target.value)} />
                            </div>
                            <div className="form-field wide">
                                <label htmlFor="service-description">Description</label>
                                <input type="text" id="service-description" placeholder="Short description (optional)"
                                    value={description} onChange={(e) => setDescription(e.target.value)} />
                            </div>
                        </div>
                        <div className="manage-buttons">
                            <button type="submit" className="primary-button">{editingId === null ? "Add service" : "Save changes"}</button>
                            {editingId !== null && <button type="button" className="outline-button" onClick={clearForm}>Cancel</button>}
                        </div>
                    </form>
                </section>

                <section className="manage-card">
                    <div className="table-top">
                        <h2>All services ({shownServices.length})</h2>
                        <div className="filters">
                            <select aria-label="Filter by category" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                                <option value="">All categories</option>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{category.name}</option>
                                ))}
                            </select>
                            <input type="text" className="search-box" placeholder="Search service by name" aria-label="Search service"
                                value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                    </div>
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr>
                                    <th>Service</th>
                                    <th>Category</th>
                                    <th>Description</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {shownServices.map((service) => (
                                    <tr key={service.id}>
                                        <td><b>{service.name}</b></td>
                                        <td>{service.categoryName}</td>
                                        <td>{service.description}</td>
                                        <td>
                                            <span className={service.isActive ? "badge badge-on" : "badge badge-off"}>
                                                {service.isActive ? "Active" : "Inactive"}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="row-buttons">
                                                <button className="small-button" onClick={() => startEdit(service)}>Edit</button>
                                                <button className="small-button" onClick={() => toggleActive(service)}>
                                                    {service.isActive ? "Deactivate" : "Activate"}
                                                </button>
                                                <button className="small-button danger" onClick={() => deleteService(service)}>Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {shownServices.length === 0 && (
                                    <tr><td colSpan="5" className="empty-row">No services found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default AdminServices;
