import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/api.js";
import { authenticate } from "../src/authRequest.js";

function setup(t, responses, action = "signup", delay = async () => {}) {
  const calls = [];
  const controller = new AbortController();
  const role = { role: "client" };
  t.mock.method(globalThis, "fetch", async (path, options) => {
    calls.push([path, options.method || "GET"]);
    const response = responses.shift();
    if (response instanceof Error) throw response;
    assert.ok(response, "Unexpected request");
    return response instanceof Response ? response : Response.json(response);
  });
  return {
    calls, controller,
    start: () => authenticate(api, action, role, controller.signal, () => {}, delay),
  };
}

test("a cold server and temporary session failure still submit signup exactly once", async (t) => {
  const client = { role: "client" };
  const { calls, start } = setup(t, [
    new Response("<html>Starting</html>"), new TypeError("Connection interrupted"),
    Response.json({ ready: false }, { status: 503 }), { ready: true },
    client, new Response("Gateway unavailable", { status: 502 }), client,
  ]);
  assert.equal(await start(), "client");
  assert.deepEqual(calls.filter(([, method]) => method === "POST"), [["/api/auth/signup", "POST"]]);
  assert.equal(calls.length, 7);
});

test("when the signup response is lost the user can log in without an automatic resubmit", async (t) => {
  const { start, calls } = setup(t, [{ ready: true }, new TypeError("Network error")]);
  await assert.rejects(start, /Try logging in/);
  assert.equal(calls.length, 2);
});

test("invalid credentials and rate limits are reported without retries", async (t) => {
  const { start, calls } = setup(t, [
    { ready: true }, Response.json({ message: "Invalid credentials" }, { status: 401 }),
    new Response("Too many", { status: 429 }),
  ], "signin");
  await assert.rejects(start, /Invalid credentials/);
  await assert.rejects(start, /Too many requests/);
  assert.equal(calls.length, 3);
});

test("leaving the page while the server starts prevents later credential submission", async (t) => {
  const { start, controller, calls } = setup(t, [{ ready: false }], "signup", async () => controller.abort());
  await assert.rejects(start, { name: "AbortError" });
  assert.equal(calls.length, 1);
});

test("a blocked session cookie is reported separately", async (t) => {
  const { start } = setup(t, [{ ready: true }, { role: "client" }, { role: null }]);
  await assert.rejects(start, /Allow cookies/);
});

test("a persistently unavailable database stops after bounded checks without a POST", async (t) => {
  const { start, calls } = setup(t, Array(9).fill({ ready: false }));
  await assert.rejects(start, /still starting/);
  assert.ok(calls.every(([, method]) => method === "GET"));
});
