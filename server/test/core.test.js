const test = require("node:test");
const assert = require("node:assert/strict");
const { equities } = require("../src/catalog");
const { candles, createMarket, day, closeTime } = require("../src/market");
const { draft, outcome, summarize, Signal, settle } = require("../src/signals");
const stock = {
  id: "NSE_EQ|INE002A01018",
  symbol: "RELIANCE",
  exchange: "NSE",
  name: "Reliance",
  code: "2885",
};
const row = ["2026-12-18T00:00:00+05:30", 10, 13, 9, 12, 100];
const now = closeTime("2026-12-18") + 3600000;
const read = (rows, time = now) =>
  candles({ status: "success", data: { candles: rows } }, time);
const rows = read([row]);
test("equity master excludes bonds and collapses duplicates", () => {
  const record = {
    exchange: "NSE",
    segment: "NSE_EQ",
    instrument_key: stock.id,
    isin: stock.id.slice(7),
    trading_symbol: "R",
    name: "R",
    instrument_type: "EQ",
  };
  assert.equal(
    equities("NSE", [
      record,
      record,
      {
        ...record,
        isin: "INE002A08018",
        instrument_key: "NSE_EQ|INE002A08018",
      },
    ]).length,
    1,
  );
  assert.throws(() => equities("BSE", [record]));
});
test("candle constraints, incomplete sessions, IST and duplicates", () => {
  assert.equal(read([row], now - 3600000).length, 0);
  for (const bad of [
    [row, row],
    [[row[0], 10, 8, 9, 11, 100]],
    [[row[0], 10, 13, 9, NaN, 100]],
    [[null]],
    null,
  ])
    assert.throws(() => read(bad));
  assert.equal(rows[0].close, 12);
});
test("coalesce downloads and reject unknown instruments", async () => {
  let hits = 0;
  const market = createMarket(async () => {
    hits++;
    return [stock];
  });
  await Promise.all([market.lookup(stock.id), market.lookup(stock.id)]);
  assert.equal(hits, 1);
  await assert.rejects(market.lookup("junk"));
});
test("Friday expiry rolls to Monday, stale entries rejected", () => {
  const signal = draft(stock, rows, "UP", now);
  assert.equal(+signal.expiresAt, closeTime("2026-12-21"));
  assert.throws(() => draft(stock, rows, "UP", now + 3 * day));
  assert.throws(() => draft(stock, rows, "OTHER", now));
  assert.throws(() => draft(stock, [], "PUT", now));
});
test("both directions, exact expiry, ties and missing data", () => {
  for (const direction of ["UP", "DOWN", "CALL", "PUT"]) {
    const s = draft(stock, rows, direction, now);
    const end = +s.expiresAt + 3600000;
    assert.equal(outcome(s, [], now), null);
    assert.equal(
      outcome(s, [{ date: "2026-12-22", close: 40 }], end + 2 * day).status,
      "cancelled",
    );
    const result = (close) =>
      outcome(s, [{ date: "2026-12-21", close }], end).status;
    assert.equal(result(12), "cancelled");
    assert.equal(
      result(13),
      ["UP", "CALL"].includes(direction) ? "won" : "lost",
    );
    assert.equal(
      result(11),
      ["DOWN", "PUT"].includes(direction) ? "won" : "lost",
    );
  }
});
test("accuracy excludes pending and cancelled", () => {
  assert.equal(summarize([]).accuracy, null);
  const stats = summarize(
    ["won", "lost", "pending", "cancelled"].map((status, i) => ({
      status,
      count: i + 1,
    })),
  );
  assert.equal(stats.total, 10);
  assert.equal(stats.accuracy, 33.33);
});
test(
  "HTTP authentication, persistence, duplicate race, settlement, analytics and cancellation",
  { skip: !process.env.TEST_MONGO_URI },
  async (t) => {
    const mongoose = require("mongoose");
    const { createApp } = require("../src/server");
    const { User, Session } = require("../src/auth");
    const dbName =
      "pf_test_" + require("node:crypto").randomBytes(8).toString("hex");
    await mongoose.connect(process.env.TEST_MONGO_URI, { dbName });
    t.after(async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await Promise.all([Signal.init(), User.init(), Session.init()]);
    const market = createMarket(async () => [stock]);
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 3);
    date.setUTCHours(11, 0, 0, 0);
    while ([0, 6].includes(date.getUTCDay()))
      date.setUTCDate(date.getUTCDate() - 1);
    const realNow = Date.now;
    t.after(() => {
      Date.now = realNow;
    });
    Date.now = () => +date;
    market.history = async () => [
      { date: date.toISOString().slice(0, 10), close: 12 },
    ];
    const server = createApp(market).listen(0);
    t.after(() => server.close());
    let cookie = "";
    async function call(path, status, body, headers = {}) {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          headers: { cookie, "content-type": "application/json", ...headers },
          method: body ? "POST" : "GET",
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      const result = await r.json();
      assert.ok(
        [status].flat().includes(r.status),
        r.status + " " + JSON.stringify(result),
      );
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      return result;
    }
    await call("stocks", 401);
    await call("stocks", 403, null, { origin: "https://invalid.example" });
    const account = {
      email: "a@example.test",
      role: "client",
      password: "a-test-password",
    };
    await call("auth/signup", 403, { ...account, role: "admin" });
    await call("auth/signup", 200, account);
    await call("stocks?limit=101", 400);
    assert.equal((await call("stocks?q=reliance&exchange=NSE", 200)).total, 1);
    await call("stocks/" + encodeURIComponent(stock.id), 200);
    const body = { asset: stock.id, direction: "UP" };
    await call("signals", 400, { ...body, status: "won" });
    await call("signals", 409, { ...body, reference: "outdated" });
    const results = await Promise.all(
      [1, 2].map(() => call("signals", [201, 409], body)),
    );
    assert.equal(results.filter((x) => x._id).length, 1);
    const s = await Signal.findOne();
    assert.equal((await call("analytics", 200)).pending, 1);
    await call("logout", 200, {});
    await call("signals", 401);
    await call("auth/signup", 200, { ...account, email: "b@example.test" });
    assert.equal((await call("signals", 200)).items.length, 0);
    await call("signals/" + s.id + "/cancel", 409, {});
    const b = await call("signals", 201, body);
    await call("signals/" + b._id + "/cancel", 200, {});
    await call("signals/" + b._id + "/cancel", 409, {});
    await call("auth/signin", 401, { ...account, password: "wrong-password" });
    await call("auth/signin", 200, account);
    market.history = async () => [
      { date: s.expiresAt.toISOString().slice(0, 10), close: 13 },
    ];
    await settle(market, +s.expiresAt + 3600000);
    assert.equal((await call("signals", 200)).items[0].outcomePrice, 13);
    const totals = await call("analytics", 200);
    assert.equal(totals.accuracy, 100);
    assert.equal(totals.assets[0].won, 1);
    assert.equal(totals.months[0].total, 1);
  },
);
test("rate limit cooldown blocks subsequent assets and failed data is never substituted", async () => {
  let calls = 0;
  const market = createMarket(null, async () => {
    calls++;
    return new Response("", { status: 429 });
  });
  for (const key of ["first", "second"])
    await assert.rejects(market.history(key), { http: 429 });
  assert.equal(calls, 1);
  await assert.rejects(
    createMarket(null, async () => new Response("{}")).history("missing"),
    { http: 502 },
  );
});

test("entry preview and submission agree at the exact IST boundaries", () => {
  const { entryWindow } = require("../src/signals");
  const start = Date.parse("2026-12-18T16:00:00+05:30");
  const cutoff = Date.parse("2026-12-21T09:15:00+05:30");
  for (const [time, open] of [[start - 1, false], [start, true], [cutoff - 1, true], [cutoff, false]]) {
    const window = entryWindow(rows, time);
    assert.equal(window.open, open);
    if (open) {
      assert.equal(+window.closesAt, cutoff);
      assert.deepEqual(window.expiresAt, draft(stock, rows, "PUT", time).expiresAt);
    } else assert.throws(() => draft(stock, rows, "PUT", time), { http: 422 });
  }
  const signal = draft(stock, rows, "PUT", start);
  for (const close of [NaN, null, 0, -1]) {
    assert.equal(entryWindow([{ ...rows[0], close }], start).open, false);
    assert.equal(outcome(signal, [{ date: "2026-12-21", close }], +signal.expiresAt + day), null);
  }
});
