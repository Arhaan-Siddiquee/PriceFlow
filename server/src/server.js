const { settings, origins } = require("./config");
const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const auth = require("./auth");
const { createMarket, fail } = require("./market");
const { Signal, entryWindow, draft, settle, analytics } = require("./signals");
const route = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
function limit(max) {
  const clients = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (clients.size >= 10000)
      for (const [key, item] of clients)
        if (item.until <= now) clients.delete(key);
    let item = clients.get(req.ip);
    if (!item || item.until <= now) {
      if (clients.size >= 10000) fail(429, "Too many clients");
      clients.set(req.ip, (item = { until: now + 60000, count: 0 }));
    }
    if (++item.count > max)
      fail(429, "Too many requests. Try again in a minute.");
    next();
  };
}
function createApp(market = createMarket()) {
  const app = express();
  const allowed = origins();
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY_HOPS === "1") app.set("trust proxy", 1);
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.headers.origin;
    if (origin && !allowed.has(origin) && origin !== "https://" + req.headers.host)
      fail(403, "Origin not allowed. Check CLIENT_ORIGIN on the API server.");
    next();
  });
  app.use("/api", cors({ origin: true, credentials: true }));
  app.get("/api/health", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });
  app.use("/api", limit(120));
  app.use("/api/auth", limit(10));
  app.use(express.json({ limit: "8kb" }));
  app.use("/api", (req, res, next) => {
    if (req.method === "POST" && !req.is("application/json"))
      fail(415, "Expected JSON");
    if (mongoose.connection.readyState !== 1) fail(503, "Database unavailable");
    next();
  });
  auth.install(app, route);
  app.get(
    "/api/stocks",
    route(async (req, res) => {
      const { exchange = "ALL", q = "", page = "1", limit = "24" } = req.query;
      if (
        !["ALL", "NSE", "BSE"].includes(exchange) ||
        typeof q !== "string" ||
        q.length > 100 ||
        ![page, limit].every(
          (v) => typeof v === "string" && /^[1-9]\d{0,4}$/.test(v),
        ) ||
        +limit > 100
      )
        fail(400, "Invalid stock filters");
      const exchanges = exchange === "ALL" ? ["NSE", "BSE"] : [exchange];
      const results = await Promise.allSettled(exchanges.map(market.directory));
      const unavailable = exchanges.filter(
        (e, i) => results[i].status === "rejected",
      );
      if (unavailable.length === exchanges.length)
        fail(503, "Stock directory unavailable. Retry shortly.");
      const term = q.trim().toUpperCase();
      const stocks = results
        .flatMap((r) => r.value || [])
        .filter(
          (s) =>
            !term ||
            [s.symbol, s.name, s.isin, s.code].some((v) =>
              v.toUpperCase().includes(term),
            ),
        );
      if (term)
        stocks.sort(
          (a, b) => Number(b.symbol === term) - Number(a.symbol === term),
        );
      res.json({
        total: stocks.length,
        unavailable,
        items: stocks.slice((page - 1) * limit, page * limit),
      });
    }),
  );
  app.get(
    "/api/stocks/:id",
    route(async (req, res) => {
      const stock = await market.lookup(req.params.id);
      const candles = await market.history(stock.id);
      res.json({ stock, candles, entry: entryWindow(candles, Date.now()) });
    }),
  );
  app.post(
    "/api/signals",
    route(async (req, res) => {
      if (
        Object.keys(req.body).some(
          (k) => !["asset", "direction", "reference"].includes(k),
        )
      )
        fail(400, "Unexpected signal field");
      const stock = await market.lookup(req.body.asset);
      const data = draft(
        stock,
        await market.history(stock.id),
        req.body.direction,
        Date.now(),
      );
      if (
        req.body.reference !== undefined &&
        req.body.reference !== data.entryDate + "@" + data.entryPrice
      )
        fail(409, "Closing price changed. Refresh before recording.");
      const signal = await Signal.create({ ...data, owner: req.session.owner });
      res.status(201).json(signal);
    }),
  );
  app.get(
    "/api/signals",
    route(async (req, res) => {
      const query = { owner: req.session.owner };
      if (req.query.before !== undefined) {
        if (!mongoose.isObjectIdOrHexString(req.query.before))
          fail(400, "Invalid cursor");
        query._id = { $lt: req.query.before };
      }
      const items = await Signal.find(query)
        .sort({ _id: -1 })
        .limit(51)
        .select("-owner -checkAt -__v")
        .lean();
      res.json({ items: items.slice(0, 50), more: items.length > 50 });
    }),
  );
  app.post(
    "/api/signals/:id/cancel",
    route(async (req, res) => {
      if (!mongoose.isObjectIdOrHexString(req.params.id))
        fail(400, "Invalid signal ID");
      const signal = await Signal.findOneAndUpdate(
        {
          _id: req.params.id,
          owner: req.session.owner,
          status: "pending",
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            status: "cancelled",
            reason: "User cancelled",
            resolvedAt: new Date(),
          },
          $unset: { checkAt: 1 },
        },
        { new: true, runValidators: true },
      );
      if (!signal) fail(409, "No cancellable signal");
      res.json(signal);
    }),
  );
  app.get(
    "/api/analytics",
    route(async (req, res) => {
      const { days = "0", asset } = req.query;
      if (
        !["0", "30", "90", "365"].includes(days) ||
        (asset !== undefined &&
          (typeof asset !== "string" ||
            !/^(NSE|BSE)_EQ\|INE[A-Z0-9]{9}$/.test(asset)))
      )
        fail(400, "Invalid filters");
      res.json(await analytics(req.session.owner, +days, asset));
    }),
  );
  const dist = path.resolve(__dirname, "../../client/priceflow/dist");
  const index = path.join(dist, "index.html");
  if (fs.existsSync(index)) {
    app.use(express.static(dist, { index: false }));
    app.get(["/", "/signin/*", "/signup/*", "/client", "/admin", "/client/*", "/admin/*"],
      (req, res) => res.sendFile(index, { headers: { "Cache-Control": "no-cache" } }));
  } else {
    app.get("/", (req, res) => res.send("PriceFlow API · Run npm run build in the repository root to serve the web app."));
  }
  app.use((req, res) => res.status(404).json({ message: "Route not found" }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === 11000)
      return res.status(409).json({
        message: req.path === "/api/auth/signup"
          ? "Account already exists. Log in with your email and password."
          : "A signal already exists for this stock and closing date."
      });
    if (err.http) return res.status(err.http).json({ message: err.message });
    if (err.status >= 400 && err.status < 500)
      return res.status(err.status).json({ message: "Invalid request" });
    console.error("Request failed", err.name);
    res.status(500).json({ message: "Request failed" });
  });
  return app;
}
async function start() {
  let config;
  try { config = settings(); }
  catch (error) { console.error(error.message); process.exit(1); }
  const { port, uri } = config;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  } catch {
    console.error("MongoDB connection failed. Start MongoDB or set MONGO_URI in server/.env. For a bundled local database use docker compose up --build.");
    process.exit(1);
  }
  await Promise.all([auth.User.init(), auth.Session.init(), Signal.init()]);
  const market = createMarket();
  const server = createApp(market).listen(port, () =>
    console.log("PriceFlow listening at http://localhost:" + port),
  );
  server.on("error", () => {
    console.error("Cannot listen on port " + port + ". Check PORT or stop the other process.");
    process.exit(1);
  });
  let running;
  const tick = () => {
    if (!running)
      running = settle(market)
        .catch(() => console.error("Settlement failed"))
        .finally(() => {
          running = null;
        });
  };
  const timer = setInterval(tick, 30000);
  tick();
  async function stop() {
    clearInterval(timer);
    await new Promise((resolve) => server.close(resolve));
    await running;
    await mongoose.disconnect();
  }
  for (const event of ["SIGINT", "SIGTERM"]) process.once(event, stop);
}
if (require.main === module)
  start().catch(() => {
    console.error("Check MongoDB connection, indexes and environment");
    process.exit(1);
  });
module.exports = { createApp };
