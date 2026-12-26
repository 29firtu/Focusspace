const mysql = require("mysql2/promise");

// Run once with npm run db:init. Existing databases and tables are kept.
async function initializeDatabase() {
  const connection = await mysql.createConnection({
    host: "localhost", user: "root", password: "", port: 3306
  });
  try {
    await connection.query("CREATE DATABASE IF NOT EXISTS focusspace_db");
    await connection.query("USE focusspace_db");
    await connection.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id VARCHAR(100) PRIMARY KEY,
        title VARCHAR(100) NOT NULL,
        completed BOOLEAN NOT NULL DEFAULT FALSE,
        priority ENUM('Normal', 'High', 'Low') NOT NULL DEFAULT 'Normal',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("focusspace_db and tasks table are ready.");
  } finally {
    await connection.end();
  }
}

initializeDatabase().catch(error => {
  console.error("Database setup failed:", error.code || error.message);
  process.exitCode = 1;
});
