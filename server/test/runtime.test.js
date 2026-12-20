const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { once } = require("node:events");
const { existsSync } = require("node:fs");
const path = require("node:path");

test("sessions persist through app restart, rotate on login and expire", {
  skip: !process.env.TEST_MONGO_URI
}, async (t) => {
  const mongoose = require("mongoose");
  const { createApp } = require("../src/server");
  const { User, Session } = require("../src/auth");
  process.env.CLIENT_ORIGIN = "https://frontend.example/, https://app.example";
  process.env.NODE_ENV = "test";
  process.env.PORT = "5000";
  delete process.env.ADMIN_PASSWORD;
  const dbName = "pf_runtime_" + randomBytes(8).toString("hex");
  await mongoose.connect(process.env.TEST_MONGO_URI, { dbName });
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all([User.init(), Session.init()]);
  async function start() {
    server = createApp().listen(0, "127.0.0.1");
    await once(server, "listening");
    return "http://127.0.0.1:" + server.address().port;
  }
  let base = await start();
  let cookie = "";
  async function call(route, status, body, origin = "http://127.0.0.1:5173") {
    const res = await fetch(base + "/api/" + route, {
      headers: { origin, cookie, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body)
    });
    assert.equal(res.status, status, route);
    if (status !== 403) assert.equal(res.headers.get("access-control-allow-origin"), origin);
    const header = res.headers.get("set-cookie");
    if (header) {
      assert.match(header, /HttpOnly/);
      cookie = header.split(";")[0];
    }
    return res.json();
  }
  for (const origin of ["http://localhost:4173", "http://localhost:5000", "https://frontend.example", "https://app.example"])
    assert.equal((await call("health", 200, undefined, origin)).ready, true);
  await call("session", 403, undefined, "https://unknown.example");
  if (existsSync(path.resolve(__dirname, "../../client/priceflow/dist/index.html"))) {
    for (const route of ["/signin/client", "/signup/client", "/admin/dashboard", "/client/products"]) {
      const res = await fetch(base + route);
      assert.equal(res.status, 200);
      assert.match(await res.text(), /id="root"/);
    }
  }
  assert.equal((await call("session", 200)).role, null);
  const client = { role: "client", email: " User@Example.test ", password: randomBytes(16).toString("hex") };
  await call("auth/signup", 200, client);
  await call("auth/signup", 409, client);
  await new Promise(resolve => server.close(resolve));
  base = await start();
  assert.equal((await call("session", 200)).role, "client");
  await call("auth/signin", 401, { ...client, password: randomBytes(16).toString("hex") });
  await call("auth/signin", 200, { ...client, email: "user@example.test" });
  assert.equal(await Session.countDocuments(), 1);
  await call("logout", 200, {});
  await call("logout", 200, {});
  assert.equal(await Session.countDocuments(), 0);
  await call("signals", 401);
  const admin = { ...client, role: "admin", email: "operator@example.test" };
  await call("auth/signup", 403, admin);
  await call("auth/signin", 503, admin);
  process.env.ADMIN_EMAIL = admin.email;
  process.env.ADMIN_PASSWORD = admin.password;
  await call("auth/signin", 200, admin);
  assert.equal((await call("session", 200)).role, "admin");
  await Session.updateMany({}, { $set: { expires: new Date(0) } });
  assert.equal((await call("session", 200)).role, null);
  await call("signals", 401);
});
