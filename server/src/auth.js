const mongoose = require("mongoose");
const {
  randomBytes,
  scrypt,
  timingSafeEqual,
  createHash,
} = require("node:crypto");
const derive = require("node:util").promisify(scrypt);
const { fail } = require("./market");
const User = mongoose.model(
  "User",
  new mongoose.Schema({
    email: { type: String, unique: true, required: true },
    salt: String,
    hash: Buffer,
    role: { type: String, enum: ["admin", "client"], required: true },
  }),
);
const Session = mongoose.model(
  "Session",
  new mongoose.Schema({
    _id: String,
    owner: mongoose.Types.ObjectId,
    role: String,
    expires: { type: Date, expires: 0 },
  }),
);
const digest = (token) => createHash("sha256").update(token).digest("hex");
const crossSite = process.env.CROSS_SITE_COOKIES === "true";
const cookies = {
  httpOnly: true,
  sameSite: crossSite ? "none" : "lax",
  secure: crossSite || process.env.NODE_ENV === "production",
  path: "/",
};
const maxAge = 8 * 3600000;

function sessionId(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)pf=([a-f0-9]{64})(?:;|$)/)?.[1];
  return token && digest(token);
}

function install(app, route) {
  app.post(
    "/api/auth/:action",
    route(async (req, res) => {
      const { action } = req.params;
      const { password, role } = req.body;
      const email = typeof req.body.email === "string" ? req.body.email.trim() : "";
      if (
        !["signin", "signup"].includes(action) ||
        !["admin", "client"].includes(role) ||
        typeof email !== "string" ||
        email.length > 254 ||
        !/^[^\s@:]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof password !== "string" ||
        password.length < 10 ||
        password.length > 128
      )
        fail(400, "Enter a valid email and a password of 10–128 characters.");
      const address = email.toLowerCase();
      let user;
      if (role === "admin") {
        const secret = process.env.ADMIN_PASSWORD;
        if (action === "signup") fail(403, "Public administrator registration is disabled.");
        const operator = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        if (!operator || !secret || secret.length < 12 || secret.length > 128)
          fail(503, "Administrator login is not configured. Use Client for a personal account.");
        if (
          address !== operator ||
          !timingSafeEqual(
            Buffer.from(digest(secret)),
            Buffer.from(digest(password)),
          )
        )
          fail(401, "Invalid credentials");
        user = await User.findOneAndUpdate(
          { email: "admin:" + address, role },
          { $setOnInsert: { role } },
          { upsert: true, new: true },
        );
      } else if (action === "signup") {
        const salt = randomBytes(16).toString("hex");
        user = await User.create({
          email: address,
          role,
          salt,
          hash: await derive(password, salt, 64),
        });
      } else {
        user = await User.findOne({ email: address, role });
        const hash = await derive(password, user?.salt || "invalid-user", 64);
        if (!user?.hash || !timingSafeEqual(hash, user.hash))
          fail(401, "Invalid credentials");
      }
      const token = randomBytes(32).toString("hex");
      await Session.create({
        _id: digest(token),
        owner: user._id,
        role,
        expires: new Date(Date.now() + maxAge),
      });
      const previous = sessionId(req);
      if (previous) await Session.deleteOne({ _id: previous });
      res.cookie("pf", token, { ...cookies, maxAge }).json({ role });
    }),
  );
  app.post("/api/logout", route(async (req, res) => {
    const id = sessionId(req);
    if (id) await Session.deleteOne({ _id: id });
    res.clearCookie("pf", cookies).json({ ok: true });
  }));
  app.use("/api", route(async (req, res, next) => {
    const id = sessionId(req);
    req.session = id && await Session.findOne({
      _id: id, expires: { $gt: new Date() }
    }).lean();
    if (req.method === "GET" && req.path === "/session")
      return res.json({ role: req.session?.role || null });
    if (!req.session) fail(401, "Please sign in");
    next();
  }));
}
module.exports = { install, User, Session };
