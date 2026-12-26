const { test } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../server");
const pool = require("../db");

async function checkEndpoint() {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  try {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/db-status");
    return { status: response.status, body: await response.json() };
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test("database status reports a successful query", async t => {
  const query = t.mock.method(pool, "query", async () => [[{ connected: 1 }]]);
  const result = await checkEndpoint();
  assert.equal(query.mock.calls[0].arguments[0], "SELECT 1 AS connected");
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { database: "focusspace_db", status: "connected" });
});

test("database status reports an unavailable database", async t => {
  t.mock.method(pool, "query", async () => { throw new Error("Database unavailable"); });
  const result = await checkEndpoint();
  assert.equal(result.status, 503);
  assert.deepEqual(result.body, { database: "focusspace_db", status: "unavailable" });
});
