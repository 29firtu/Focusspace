const mysql = require("mysql2/promise");

// Local XAMPP defaults. Change these values if your local MySQL setup differs.
const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "focusspace_db",
  port: 3306,
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = pool;
