const { test } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../server.js");

test("Express serves the frontend and status endpoint", async () => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    for (const [url, expected] of [
      ["/", "FocusSpace"],
      ["/style.css", "--accent"],
      ["/app.js", "toggleTimer"]
    ]) {
      const response = await fetch(base + url);
      assert.equal(response.status, 200, url);
      assert.ok((await response.text()).includes(expected), url);
    }
    const status = await fetch(base + "/api/status");
    assert.equal(status.status, 200);
    assert.deepEqual(await status.json(), { application: "FocusSpace", status: "ok" });
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
