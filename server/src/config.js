const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

function origins() {
  const allowed = new Set();
  const configured = process.env.CLIENT_ORIGIN || "";
  for (const raw of configured.split(",").map(s => s.trim()).filter(Boolean)) {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) {
      throw Error("Invalid CLIENT_ORIGIN");
    }
    allowed.add(url.origin);
  }
  if (process.env.NODE_ENV !== "production") {
    for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
      for (const port of [5173, 4173, Number(process.env.PORT || 5000)]) {
        allowed.add("http://" + host + ":" + port);
      }
    }
  }
  return allowed;
}

function settings() {
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("PORT must be between 1 and 65535.");
  const uri = process.env.MONGO_URI?.trim() ||
    (process.env.NODE_ENV !== "production" && "mongodb://127.0.0.1:27017/priceflow");
  if (!uri) throw Error("Set MONGO_URI before starting the production server.");
  try { origins(); } catch { throw Error("CLIENT_ORIGIN must contain valid origins separated by commas."); }
  return { port, uri };
}
module.exports = { settings, origins };
