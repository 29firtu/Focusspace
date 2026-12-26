const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const app = require("../server");
const pool = require("../db");

test("tasks are saved, updated and deleted in MySQL", async () => {
  const id = randomUUID();
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const base = "http://127.0.0.1:" + server.address().port + "/api/tasks";
  const request = (url, method, body) => fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  try {
    const created = await request(base, "POST", { id, text: "FocusSpace integration test" });
    assert.equal(created.status, 201);
    let tasks = await (await fetch(base)).json();
    assert.equal(tasks.find(task => task.id === id).done, false);
    const updated = await request(base + "/" + id, "PATCH", { done: true, priority: "High" });
    assert.equal(updated.status, 200);
    tasks = await (await fetch(base)).json();
    assert.equal(tasks.find(task => task.id === id).done, true);
    assert.equal(tasks.find(task => task.id === id).priority, "High");
    assert.equal((await request(base + "/" + id, "DELETE")).status, 200);
    tasks = await (await fetch(base)).json();
    assert.equal(tasks.some(task => task.id === id), false);
  } finally {
    try { await pool.query("DELETE FROM tasks WHERE id = ?", [id]); }
    finally {
      await new Promise(resolve => server.close(resolve));
      await pool.end();
    }
  }
});
