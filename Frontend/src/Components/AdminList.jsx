import { useState, useEffect } from "react";
import AdminSidebar from "./AdminSidebar.jsx";
import { apiRequest, showMessage } from "../JS/api.js";
import "../CSS/dashboard.css";
import "../CSS/adminManage.css";
import "../CSS/providerPages.css";
import "../CSS/requestPages.css";

// One reusable admin list page: a title, optional search box and status filter, and a table.
// Props:
//   active      name in the sidebar           endpoint   e.g. "/api/admin/monitor/bookings"
//   title, text heading and short help         statuses   list of statuses for the filter ([] = no filter)
//   searchHint  placeholder (null = no search) columns    [{ label, render: (row) => ... }]
//   pick        turns the backend answer into the rows (for answers that are not a plain list)
//   extra       optional (data, reload) => JSX shown above the table (e.g. totals)
//   rowKey      unique field of a row (default "id")
const AdminList = ({ active, endpoint, title, text, statuses = [], searchHint = null, columns, pick = (data) => data, extra = null, rowKey = "id", extraFilter = null }) => {
    const [data, setData] = useState(null);
    const [status, setStatus] = useState("");
    const [search, setSearch] = useState("");
    const [filter2, setFilter2] = useState("");

    // filters go to the backend in the address, e.g. ?status=PAID&search=sita
    let load = async () => {
        let params = new URLSearchParams();
        if (status) params.set("status", status);
        if (search.trim()) params.set("search", search.trim());
        if (extraFilter && filter2) params.set(extraFilter.name, filter2);
        let result = await apiRequest(endpoint + (params.toString() ? "?" + params.toString() : ""));
        if (result.ok) {
            setData(result.data);
        } else {
            showMessage(result);
        }
    };

    useEffect(() => {
        load();
    }, [status, filter2]);

    let rows = data === null ? [] : pick(data);

    return (
        <div className="admin-layout">
            <AdminSidebar active={active} />
            <main className="admin-content">
                <h1 className="page-title">{title}</h1>
                <p className="page-text">{text}</p>
                {data !== null && extra && extra(data, load)}
                <section className="manage-card">
                    <div className="table-top">
                        <h2>{rows.length} found</h2>
                        <div className="manage-buttons">
                            {extraFilter && (
                                <select className="slot-input" aria-label={extraFilter.label} value={filter2} onChange={(e) => setFilter2(e.target.value)}>
                                    <option value="">All {extraFilter.label}</option>
                                    {extraFilter.options.map((o) => <option key={o} value={o}>{o}</option>)}
                                </select>
                            )}
                            {statuses.length > 0 && (
                                <select className="slot-input" aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="">All statuses</option>
                                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                </select>
                            )}
                            {searchHint && (
                                <form onSubmit={(e) => { e.preventDefault(); load(); }} className="manage-buttons">
                                    <input type="text" className="search-box" placeholder={searchHint} aria-label="Search"
                                        value={search} onChange={(e) => setSearch(e.target.value)} />
                                    <button type="submit" className="small-button">Search</button>
                                </form>
                            )}
                        </div>
                    </div>
                    <div className="table-wrap">
                        <table className="manage-table">
                            <thead>
                                <tr>{columns.map((c) => <th key={c.label}>{c.label}</th>)}</tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr key={row[rowKey]}>{columns.map((c) => <td key={c.label}>{c.render(row, load)}</td>)}</tr>
                                ))}
                                {data !== null && rows.length === 0 && (
                                    <tr><td colSpan={columns.length} className="empty-row">Nothing found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
};

// small helpers used by the admin list pages
export const badge = (value) => <span className={"badge status-" + String(value).toLowerCase()}>{value}</span>;
export const money = (value) => "Rs. " + Number(value).toLocaleString("en-IN");
export const day = (value) => (value ? new Date(String(value).length === 10 ? value + "T00:00:00" : value).toLocaleDateString("en-GB") : "-");

export default AdminList;
