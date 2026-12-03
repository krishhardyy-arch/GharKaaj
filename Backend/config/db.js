const mysql = require("mysql2/promise");
require("dotenv").config();

// one pool is shared by the whole backend
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    // DATE columns (like preferred_date) come back as "2026-12-09" text, not a JavaScript Date,
    // otherwise the date can move one day because of the time zone
    dateStrings: ["DATE"],
    connectionLimit: 10
});

module.exports = db;
