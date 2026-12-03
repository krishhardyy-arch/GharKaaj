import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// "2026-12-04" for today, used as the smallest date in the date box
let todayText = () => {
    let now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
};

// Customer: create a service request (wireframe 1)
const CustomerNewRequest = () => {
    const [services, setServices] = useState([]);
    const [areas, setAreas] = useState([]);
    const [categoryId, setCategoryId] = useState("");
    const [form, setForm] = useState({
        serviceId: "", problemDescription: "", contactPhone: "", areaId: "",
        houseNumber: "", street: "", landmark: "",
        preferredDate: "", startTime: "", endTime: "", priority: "NORMAL"
    });
    const [submitted, setSubmitted] = useState(null);   // answer of the backend after a successful submit
    const navigate = useNavigate();

    useEffect(() => {
        let loadData = async () => {
            let serviceResult = await apiRequest("/api/catalogue/services");
            let areaResult = await apiRequest("/api/catalogue/areas");
            let meResult = await apiRequest("/api/auth/me");
            if (serviceResult.ok) setServices(serviceResult.data);
            if (areaResult.ok) setAreas(areaResult.data);
            // contact number is filled from the profile, the customer can change it
            if (meResult.ok) setForm((old) => ({ ...old, contactPhone: meResult.data.phone }));
        };
        loadData();
    }, []);

    // one function for all inputs, it uses the name attribute of the input
    let handleChange = (event) => {
        setForm({ ...form, [event.target.name]: event.target.value });
    };

    // categories are taken from the services list, so only categories with active services are shown
    let categories = [];
    for (let service of services) {
        if (!categories.some((category) => category.id === service.categoryId)) {
            categories.push({ id: service.categoryId, name: service.categoryName });
        }
    }
    let servicesOfCategory = services.filter((service) => String(service.categoryId) === categoryId);

    let checkForm = () => {
        if (form.serviceId === "") return "Please choose the service category and problem type";
        if (form.problemDescription.trim().length < 20) return "Please describe the problem in at least 20 characters";
        if (!/^\d{10}$/.test(form.contactPhone.trim())) return "Contact number must be exactly 10 digits";
        if (form.areaId === "") return "Please choose your area";
        if (form.houseNumber.trim() === "" || form.street.trim() === "") return "Please enter house number and street";
        if (form.preferredDate === "") return "Please choose the preferred date";
        if (form.preferredDate < todayText()) return "Preferred date cannot be in the past";
        if (form.startTime === "" || form.endTime === "") return "Please choose the preferred time";
        if (form.endTime <= form.startTime) return "'Time to' must be after 'Time from'";
        return "";
    };

    let submitRequest = async (event) => {
        event.preventDefault();
        let problem = checkForm();
        if (problem) {
            alert(problem);
            return;
        }
        let result = await apiRequest("/api/customer/requests", "POST", {
            ...form,
            serviceId: Number(form.serviceId),
            areaId: Number(form.areaId)
        });
        if (result.ok) {
            setSubmitted(result.data);
            window.scrollTo(0, 0);
        } else {
            showMessage(result);
        }
    };

    // after submitting, the success box from the wireframe is shown instead of the form
    if (submitted) {
        return (
            <>
                <UserNavbar role="CUSTOMER" active="My Requests" />
                <main className="dashboard-main">
                    <section className="manage-card success-card">
                        <h2>Request submitted successfully</h2>
                        <dl className="detail-list">
                            <dt>Ticket ID</dt><dd><b>{submitted.ticketNo}</b></dd>
                            <dt>Service</dt><dd>{submitted.categoryName} ({submitted.serviceName})</dd>
                            <dt>Status</dt><dd><span className="badge status-open">OPEN - Waiting for provider</span></dd>
                        </dl>
                        <div className="manage-buttons">
                            <Link to="/customer-requests" className="primary-button">View my requests</Link>
                            <button className="outline-button" onClick={() => window.location.reload()}>Create another</button>
                        </div>
                    </section>
                </main>
            </>
        );
    }

    return (
        <>
            <UserNavbar role="CUSTOMER" active="My Requests" />
            <main className="dashboard-main">
                <h1 className="page-title">Create a service request</h1>
                <p className="page-text">Fields marked <span className="required">*</span> are required.</p>

                <div className="request-layout">
                    <form className="manage-card" onSubmit={submitRequest}>
                        <div className="manage-form">
                            <div className="form-field">
                                <label htmlFor="category">Service category <span className="required">*</span></label>
                                <select id="category" value={categoryId}
                                    onChange={(e) => { setCategoryId(e.target.value); setForm({ ...form, serviceId: "" }); }}>
                                    <option value="">Choose a category</option>
                                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                                </select>
                            </div>
                            <div className="form-field">
                                <label htmlFor="serviceId">Service / problem type <span className="required">*</span></label>
                                <select id="serviceId" name="serviceId" value={form.serviceId} onChange={handleChange} disabled={categoryId === ""}>
                                    <option value="">{categoryId === "" ? "Choose a category first" : "Choose the problem type"}</option>
                                    {servicesOfCategory.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                                </select>
                            </div>
                            <div className="form-field wide">
                                <label htmlFor="problemDescription">Problem description <span className="required">*</span></label>
                                <textarea id="problemDescription" name="problemDescription" rows="4" maxLength="500"
                                    placeholder="Describe what is wrong, when it started and any sounds or leaks"
                                    value={form.problemDescription} onChange={handleChange} />
                                <span className="small-text">{form.problemDescription.length} / 500 characters. Please enter at least 20 characters.</span>
                            </div>
                            <div className="form-field">
                                <label htmlFor="contactPhone">Contact number <span className="required">*</span></label>
                                <input type="text" id="contactPhone" name="contactPhone" maxLength="10" placeholder="98XXXXXXXX"
                                    value={form.contactPhone} onChange={handleChange} />
                                <span className="small-text">Filled from your profile. You can change it.</span>
                            </div>
                            <div className="form-field">
                                <label htmlFor="areaId">Area <span className="required">*</span></label>
                                <select id="areaId" name="areaId" value={form.areaId} onChange={handleChange}>
                                    <option value="">Choose your area</option>
                                    {areas.map((area) => <option key={area.id} value={area.id}>{area.areaName}, {area.city}</option>)}
                                </select>
                            </div>
                            <div className="form-field">
                                <label htmlFor="houseNumber">House number <span className="required">*</span></label>
                                <input type="text" id="houseNumber" name="houseNumber" maxLength="30" placeholder="e.g. 23-B"
                                    value={form.houseNumber} onChange={handleChange} />
                            </div>
                            <div className="form-field">
                                <label htmlFor="street">Street <span className="required">*</span></label>
                                <input type="text" id="street" name="street" maxLength="100" placeholder="e.g. Airport Road"
                                    value={form.street} onChange={handleChange} />
                            </div>
                            <div className="form-field wide">
                                <label htmlFor="landmark">Nearby landmark (optional)</label>
                                <input type="text" id="landmark" name="landmark" maxLength="150" placeholder="e.g. Opposite the red water tank"
                                    value={form.landmark} onChange={handleChange} />
                            </div>
                            <div className="form-field">
                                <label htmlFor="preferredDate">Preferred date <span className="required">*</span></label>
                                <input type="date" id="preferredDate" name="preferredDate" min={todayText()}
                                    value={form.preferredDate} onChange={handleChange} />
                            </div>
                            <div className="form-field time-pair">
                                <div>
                                    <label htmlFor="startTime">Time from <span className="required">*</span></label>
                                    <input type="time" id="startTime" name="startTime" value={form.startTime} onChange={handleChange} />
                                </div>
                                <div>
                                    <label htmlFor="endTime">Time to <span className="required">*</span></label>
                                    <input type="time" id="endTime" name="endTime" value={form.endTime} onChange={handleChange} />
                                </div>
                            </div>
                            <div className="form-field wide">
                                <label>Priority <span className="required">*</span></label>
                                <div className="tab-row">
                                    {["NORMAL", "HIGH", "URGENT"].map((level) => (
                                        <button type="button" key={level} className={form.priority === level ? "tab-button active" : "tab-button"}
                                            onClick={() => setForm({ ...form, priority: level })}>
                                            {level.charAt(0) + level.slice(1).toLowerCase()}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <p className="small-text photo-note">Photo upload will be added in a later version.</p>
                        <div className="manage-buttons">
                            <button type="submit" className="primary-button">Submit request</button>
                            <button type="button" className="outline-button" onClick={() => navigate("/customer-requests")}>Cancel</button>
                        </div>
                    </form>

                    <aside className="manage-card side-note">
                        <h2>What happens next</h2>
                        <p>Your request will be shared with eligible verified service providers who match your required skill, service area and availability.</p>
                        <p>You will receive a quotation when a suitable provider accepts your request.</p>
                        <p>Writing the request yourself is the main method. AI help is optional and comes later.</p>
                    </aside>
                </div>
            </main>
        </>
    );
};

export default CustomerNewRequest;
