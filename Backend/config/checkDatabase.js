const db = require("./db");

// Runs once when the server starts. It checks that the MySQL tables have the columns the code needs.
// If the database was created with an older schema.sql, it prints which migration file to run,
// instead of the pages only showing "Something went wrong on the server".
const needed = [
    { table: "service_requests", column: "contact_phone", fix: "database/migrations/2026-12-04b_request_address_fields.sql" },
    { table: "service_requests", column: "house_number", fix: "database/migrations/2026-12-04b_request_address_fields.sql" },
    { table: "service_requests", column: "street", fix: "database/migrations/2026-12-04b_request_address_fields.sql" },
    { table: "service_requests", column: "landmark", fix: "database/migrations/2026-12-04b_request_address_fields.sql" },
    { table: "service_events", column: "event_type", fix: "database/schema.sql (service_events table is missing)" }
];

const checkDatabase = async () => {
    try {
        let [rows] = await db.query(
            "SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()"
        );
        let have = new Set(rows.map((row) => row.t + "." + row.c));
        let missing = needed.filter((item) => !have.has(item.table + "." + item.column));
        if (missing.length === 0) {
            console.log("Database check: OK");
            return;
        }
        console.log("\n================ DATABASE IS OUT OF DATE ================");
        for (let item of missing) {
            console.log("Missing column " + item.table + "." + item.column + "  ->  run " + item.fix);
        }
        console.log("=========================================================\n");
    } catch (error) {
        console.log("Database check failed. Is MySQL running and is .env correct?", error.message);
    }
};

module.exports = checkDatabase;
