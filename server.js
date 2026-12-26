const express = require("express");
const path = require("node:path");
const pool = require("./db");

const app = express();
const publicDirectory = path.join(__dirname, "public");
app.use(express.json());

function taskFromRow(row) {
  return { id: row.id, text: row.title, done: Boolean(row.completed), priority: row.priority };
}

// The app uses one shared task list for this beginner-friendly version.
app.get("/api/tasks", async (request, response) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, title, completed, priority FROM tasks ORDER BY created_at DESC, id DESC"
    );
    response.json(rows.map(taskFromRow));
  } catch (error) {
    console.error("Could not load tasks:", error.code || error.message);
    response.status(503).json({ error: "Could not load tasks. Check MySQL." });
  }
});

app.post("/api/tasks", async (request, response) => {
  const { id, text, done = false, priority = "Normal" } = request.body || {};
  if (typeof id !== "string" || !/^[a-zA-Z0-9-]{1,100}$/.test(id) ||
      typeof text !== "string" || !text.trim() || text.trim().length > 100 ||
      typeof done !== "boolean" || !["Normal", "High", "Low"].includes(priority)) {
    return response.status(400).json({ error: "Enter a valid task." });
  }
  try {
    await pool.query("INSERT INTO tasks (id, title, completed, priority) VALUES (?, ?, ?, ?)",
      [id, text.trim(), done, priority]);
    response.status(201).json({ id, text: text.trim(), done, priority });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ error: "Task already exists." });
    console.error("Could not create task:", error.code || error.message);
    response.status(503).json({ error: "Could not save task. Check MySQL." });
  }
});

app.patch("/api/tasks/:id", async (request, response) => {
  const { done, priority } = request.body || {};
  if (typeof done !== "boolean" || !["Normal", "High", "Low"].includes(priority)) {
    return response.status(400).json({ error: "Enter valid task details." });
  }
  try {
    const [result] = await pool.query("UPDATE tasks SET completed = ?, priority = ? WHERE id = ?",
      [done, priority, request.params.id]);
    if (!result.affectedRows) return response.status(404).json({ error: "Task not found." });
    response.json({ id: request.params.id, done, priority });
  } catch (error) {
    console.error("Could not update task:", error.code || error.message);
    response.status(503).json({ error: "Could not update task. Check MySQL." });
  }
});

app.delete("/api/tasks/:id", async (request, response) => {
  try {
    const [result] = await pool.query("DELETE FROM tasks WHERE id = ?", [request.params.id]);
    if (!result.affectedRows) return response.status(404).json({ error: "Task not found." });
    response.json({ ok: true });
  } catch (error) {
    console.error("Could not delete task:", error.code || error.message);
    response.status(503).json({ error: "Could not delete task. Check MySQL." });
  }
});

// A small route for checking that the server is running.
app.get("/api/status", (request, response) => {
  response.json({ application: "FocusSpace", status: "ok" });
});

// Run a small query to confirm that MySQL is reachable.
app.get("/api/db-status", async (request, response) => {
  try {
    await pool.query("SELECT 1 AS connected");
    response.json({ database: "focusspace_db", status: "connected" });
  } catch (error) {
    console.error("Database connection check failed:", error.code || error.message);
    response.status(503).json({ database: "focusspace_db", status: "unavailable" });
  }
});

// Serve the existing HTML, CSS and JavaScript from this folder.
app.use(express.static(publicDirectory));

// Start listening only when running "node server.js" directly.
// Tests can import the app and use a temporary port.
if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`FocusSpace is running at http://localhost:${port}`);
  });
}

module.exports = app;
