import { useState, useEffect } from "react";
import UserNavbar from "../Components/UserNavbar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// turns a list like [{categoryName: "Plumbing", ...}] into { Plumbing: [...] } so we can show one box per group
let groupBy = (list, key) => {
    let groups = {};
    for (let item of list) {
        if (!groups[item[key]]) {
            groups[item[key]] = [];
        }
        groups[item[key]].push(item);
    }
    return groups;
};

// Provider profile page: details, skills, service areas and weekly availability.
// Each section has its own Save button, and each one calls its own API route.
const ProviderProfile = () => {
    const [profile, setProfile] = useState(null);
    const [allServices, setAllServices] = useState([]);
    const [allAreas, setAllAreas] = useState([]);

    // form values
    const [bio, setBio] = useState("");
    const [experienceYears, setExperienceYears] = useState("0");
    const [idDocumentNumber, setIdDocumentNumber] = useState("");
    const [isAcceptingRequests, setIsAcceptingRequests] = useState(true);
    const [skillIds, setSkillIds] = useState([]);
    const [areaIds, setAreaIds] = useState([]);
    const [slots, setSlots] = useState([]);

    let loadProfile = async () => {
        let result = await apiRequest("/api/provider/profile");
        if (!result.ok) {
            showMessage(result);
            return;
        }
        let data = result.data;
        setProfile(data);
        setBio(data.bio);
        setExperienceYears(String(data.experienceYears));
        setIdDocumentNumber(data.idDocumentNumber);
        setIsAcceptingRequests(data.isAcceptingRequests);
        setSkillIds(data.skills.map((skill) => skill.id));
        setAreaIds(data.areas.map((area) => area.id));
        setSlots(data.availability);
    };

    useEffect(() => {
        let loadAll = async () => {
            let serviceResult = await apiRequest("/api/catalogue/services");
            let areaResult = await apiRequest("/api/catalogue/areas");
            if (serviceResult.ok) {
                setAllServices(serviceResult.data);
            }
            if (areaResult.ok) {
                setAllAreas(areaResult.data);
            }
            await loadProfile();
        };
        loadAll();
    }, []);

    // adds the id when the box is ticked, removes it when the box is unticked
    let toggleId = (list, setList, id) => {
        if (list.includes(id)) {
            setList(list.filter((item) => item !== id));
        } else {
            setList([...list, id]);
        }
    };

    let saveDetails = async (event) => {
        event.preventDefault();
        let experience = Number(experienceYears);
        if (!Number.isInteger(experience) || experience < 0 || experience > 60) {
            alert("Experience must be a whole number between 0 and 60");
            return;
        }
        let result = await apiRequest("/api/provider/profile", "PUT", {
            bio: bio,
            experienceYears: experience,
            idDocumentNumber: idDocumentNumber,
            isAcceptingRequests: isAcceptingRequests
        });
        showMessage(result);
        if (result.ok) {
            loadProfile();
        }
    };

    let saveSkills = async () => {
        if (skillIds.length === 0) {
            alert("Please choose at least one service you can do");
            return;
        }
        let result = await apiRequest("/api/provider/skills", "PUT", { serviceIds: skillIds });
        showMessage(result);
        if (result.ok) {
            loadProfile();
        }
    };

    let saveAreas = async () => {
        if (areaIds.length === 0) {
            alert("Please choose at least one service area");
            return;
        }
        let result = await apiRequest("/api/provider/areas", "PUT", { areaIds: areaIds });
        showMessage(result);
        if (result.ok) {
            loadProfile();
        }
    };

    // availability rows
    let addSlot = () => {
        setSlots([...slots, { dayOfWeek: 0, startTime: "09:00", endTime: "17:00" }]);
    };
    let changeSlot = (index, field, value) => {
        let copy = slots.map((slot, i) => (i === index ? { ...slot, [field]: value } : slot));
        setSlots(copy);
    };
    let removeSlot = (index) => {
        setSlots(slots.filter((slot, i) => i !== index));
    };
    let saveAvailability = async () => {
        if (slots.length === 0) {
            alert("Please add at least one working time");
            return;
        }
        for (let slot of slots) {
            if (slot.startTime === "" || slot.endTime === "" || slot.endTime <= slot.startTime) {
                alert("Every row needs a start time and an end time after it");
                return;
            }
        }
        let result = await apiRequest("/api/provider/availability", "PUT", {
            slots: slots.map((slot) => ({ ...slot, dayOfWeek: Number(slot.dayOfWeek) }))
        });
        showMessage(result);
        if (result.ok) {
            loadProfile();
        }
    };

    let resubmit = async () => {
        let result = await apiRequest("/api/provider/resubmit", "POST");
        showMessage(result);
        if (result.ok) {
            loadProfile();
        }
    };

    if (profile === null) {
        return (
            <>
                <UserNavbar role="PROVIDER" active="My Profile" />
                <main className="dashboard-main"><p>Loading your profile...</p></main>
            </>
        );
    }

    let serviceGroups = groupBy(allServices, "categoryName");
    let areaGroups = groupBy(allAreas, "city");

    return (
        <>
            <UserNavbar role="PROVIDER" active="My Profile" name={profile.fullName.split(" ")[0]} />
            <main className="dashboard-main">
                <h1 className="page-title">My profile</h1>
                <p className="page-text">
                    Customers' requests are matched to you using your skills, service areas and availability.
                    Account: <span className={"badge status-" + profile.verificationStatus.toLowerCase()}>{profile.verificationStatus}</span>
                </p>

                {profile.verificationStatus === "PENDING" && (
                    <section className="status-box status-pending">
                        Your profile is waiting for admin approval. Add your skills and service areas so the admin can approve you.
                    </section>
                )}
                {profile.verificationStatus === "REJECTED" && (
                    <section className="status-box status-rejected">
                        <p>Your profile was rejected. Reason: {profile.rejectionReason || "not given"}</p>
                        <p className="small-text">Fix the problem below, then send your profile to the admin again.</p>
                        <button className="primary-button resubmit-button" onClick={resubmit}>Send for verification again</button>
                    </section>
                )}

                {/* 1. professional details */}
                <section className="manage-card section-gap">
                    <h2>Professional details</h2>
                    <form onSubmit={saveDetails}>
                        <div className="manage-form">
                            <div className="form-field">
                                <label htmlFor="experience">Experience (years) <span className="required">*</span></label>
                                <input type="number" id="experience" min="0" max="60"
                                    value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} />
                            </div>
                            <div className="form-field">
                                <label htmlFor="id-number">Citizenship / ID number</label>
                                <input type="text" id="id-number" placeholder="Shown only to the admin"
                                    value={idDocumentNumber} onChange={(e) => setIdDocumentNumber(e.target.value)} />
                            </div>
                            <div className="form-field wide">
                                <label htmlFor="bio">About me</label>
                                <textarea id="bio" rows="3" maxLength="1000" placeholder="Example: 5 years repairing refrigerators and ACs"
                                    value={bio} onChange={(e) => setBio(e.target.value)} />
                            </div>
                            <div className="form-field wide">
                                <label className="switch-row">
                                    <input type="checkbox" checked={isAcceptingRequests}
                                        onChange={(e) => setIsAcceptingRequests(e.target.checked)} />
                                    Available for new requests
                                </label>
                                <span className="small-text">Turn this off when you are busy or on leave. You will not get new requests.</span>
                            </div>
                        </div>
                        <button type="submit" className="primary-button">Save details</button>
                    </form>
                </section>

                {/* 2. skills */}
                <section className="manage-card">
                    <h2>Skills (services I can do) <span className="count-text">{skillIds.length} selected</span></h2>
                    <div className="choice-groups">
                        {Object.keys(serviceGroups).map((category) => (
                            <fieldset key={category} className="choice-group">
                                <legend>{category}</legend>
                                {serviceGroups[category].map((service) => (
                                    <label key={service.id} className="choice">
                                        <input type="checkbox" checked={skillIds.includes(service.id)}
                                            onChange={() => toggleId(skillIds, setSkillIds, service.id)} />
                                        {service.name}
                                    </label>
                                ))}
                            </fieldset>
                        ))}
                    </div>
                    <button className="primary-button" onClick={saveSkills}>Save skills</button>
                </section>

                {/* 3. service areas */}
                <section className="manage-card">
                    <h2>Service areas (where I can go) <span className="count-text">{areaIds.length} selected</span></h2>
                    <div className="choice-groups">
                        {Object.keys(areaGroups).map((city) => (
                            <fieldset key={city} className="choice-group">
                                <legend>{city}</legend>
                                {areaGroups[city].map((area) => (
                                    <label key={area.id} className="choice">
                                        <input type="checkbox" checked={areaIds.includes(area.id)}
                                            onChange={() => toggleId(areaIds, setAreaIds, area.id)} />
                                        {area.areaName}
                                    </label>
                                ))}
                            </fieldset>
                        ))}
                    </div>
                    <button className="primary-button" onClick={saveAreas}>Save areas</button>
                </section>

                {/* 4. weekly availability */}
                <section className="manage-card" id="availability">
                    <h2>Weekly availability</h2>
                    <p className="small-text slot-help">Add the days and times you usually work. You can add two rows for one day, for example 9-12 and 13-17.</p>
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr><th>Day</th><th>From</th><th>To</th><th></th></tr>
                            </thead>
                            <tbody>
                                {slots.map((slot, index) => (
                                    <tr key={index}>
                                        <td>
                                            <select aria-label="Day" className="slot-input" value={slot.dayOfWeek}
                                                onChange={(e) => changeSlot(index, "dayOfWeek", Number(e.target.value))}>
                                                {dayNames.map((day, number) => <option key={day} value={number}>{day}</option>)}
                                            </select>
                                        </td>
                                        <td><input type="time" aria-label="From" className="slot-input" value={slot.startTime}
                                            onChange={(e) => changeSlot(index, "startTime", e.target.value)} /></td>
                                        <td><input type="time" aria-label="To" className="slot-input" value={slot.endTime}
                                            onChange={(e) => changeSlot(index, "endTime", e.target.value)} /></td>
                                        <td><button className="small-button danger" onClick={() => removeSlot(index)}>Remove</button></td>
                                    </tr>
                                ))}
                                {slots.length === 0 && (
                                    <tr><td colSpan="4" className="empty-row">No working times added yet</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="manage-buttons section-gap">
                        <button className="outline-button" onClick={addSlot}>+ Add working time</button>
                        <button className="primary-button" onClick={saveAvailability}>Save availability</button>
                    </div>
                </section>
            </main>
        </>
    );
};

export default ProviderProfile;
