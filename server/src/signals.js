const mongoose = require("mongoose");
const { day, ist, closeTime, fail } = require("./market");
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Types.ObjectId, required: true },
    asset: { type: String, required: true },
    symbol: { type: String, required: true },
    source: { type: String, enum: ["manual"], required: true },
    timeframe: { type: String, enum: ["1d"], default: "1d" },
    direction: { type: String, enum: ["CALL", "PUT"], required: true },
    entryDate: { type: String, required: true },
    entryPrice: { type: Number, required: true, min: 0.000001 },
    expiresAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["pending", "won", "lost", "cancelled"],
      default: "pending",
    },
    outcomePrice: Number,
    resolvedAt: Date,
    reason: String,
    checkAt: Date,
  },
  { timestamps: true },
);
schema.index({ owner: 1, asset: 1, source: 1, entryDate: 1 }, { unique: true });
schema.index({ owner: 1, _id: -1 });
schema.index({ owner: 1, source: 1, createdAt: -1 });
schema.index({ status: 1, checkAt: 1 });
const Signal = mongoose.model("Signal", schema);

function entryWindow(rows, now) {
  const last = rows.at(-1);
  const close = closeTime(last?.date);
  if (!Number.isFinite(close) || ist(close) !== last.date ||
      !Number.isFinite(last.close) || last.close <= 0 || now < close + 1800000)
    return { open: false, reason: "No completed close" };
  let expiry = close + day;
  while ([0, 6].includes(new Date(expiry).getUTCDay())) expiry += day;
  const cutoff = expiry - 375 * 60000;
  if (now >= cutoff)
    return { open: false, reason: "Entry closed or data stale. Wait for a fresh close after 16:00 IST." };
  return { open: true, expiresAt: new Date(expiry), closesAt: new Date(cutoff) };
}

function draft(stock, rows, direction, now) {
  if (!["CALL", "PUT", "UP", "DOWN"].includes(direction))
    fail(400, "Choose CALL or PUT");
  const entry = entryWindow(rows, now);
  if (!entry.open) fail(422, entry.reason);
  const last = rows.at(-1);
  return {
    asset: stock.id,
    symbol: stock.symbol,
    entryPrice: last.close,
    entryDate: last.date,
    source: "manual",
    direction: ["UP", "CALL"].includes(direction) ? "CALL" : "PUT",
    expiresAt: entry.expiresAt,
    checkAt: new Date(+entry.expiresAt + 1800000),
  };
}

function outcome(signal, rows, now) {
  const expiry = +signal.expiresAt;
  if (
    !Number.isFinite(expiry) ||
    !Number.isFinite(signal.entryPrice) ||
    signal.entryPrice <= 0 ||
    !["CALL", "PUT"].includes(signal.direction)
  )
    return { status: "cancelled", reason: "Invalid signal" };
  if (now < expiry + 1800000) return null;
  const row = rows.find((r) => r.date === ist(expiry));
  if (!Number.isFinite(row?.close) || row.close <= 0)
    return now >= expiry + 2 * day
      ? { status: "cancelled", reason: "Missing expiry close" }
      : null;
  const outcomePrice = row.close;
  if (outcomePrice === signal.entryPrice)
    return { status: "cancelled", outcomePrice, reason: "Flat close" };
  const won =
    outcomePrice > signal.entryPrice === (signal.direction === "CALL");
  return { status: won ? "won" : "lost", outcomePrice };
}

async function settle(market, now = Date.now()) {
  for (let i = 0; i < 5; i++) {
    const s = await Signal.findOneAndUpdate(
      { status: "pending", checkAt: { $lte: new Date(now) } },
      { $set: { checkAt: new Date(now + 10 * 60000) } },
      { sort: { checkAt: 1 } },
    ).lean();
    if (!s) break;
    let result;
    try {
      result = outcome(s, await market.history(s.asset), now);
    } catch {
      if (now < +s.expiresAt + 7 * day) continue;
      result = {
        status: "cancelled",
        reason: "Provider unavailable for seven days",
      };
    }
    if (result)
      await Signal.updateOne(
        { _id: s._id, status: "pending" },
        {
          $set: { ...result, resolvedAt: new Date(now) },
          $unset: { checkAt: 1 },
        },
        { runValidators: true },
      );
  }
}
function summarize(rows) {
  const stats = { total: 0, won: 0, lost: 0, pending: 0, cancelled: 0 };
  for (const { status, count } of rows) {
    if (!["won", "lost", "pending", "cancelled"].includes(status)) continue;
    stats.total += count;
    stats[status] += count;
  }
  const resolved = stats.won + stats.lost;
  return {
    ...stats,
    resolved,
    accuracy: resolved
      ? Math.round((10000 * stats.won) / resolved) / 100
      : null,
  };
}
async function analytics(owner, days, asset) {
  const match = {
    owner,
    source: "manual",
    direction: { $in: ["CALL", "PUT"] },
    entryPrice: { $gt: 0 },
    $or: [
      { status: { $in: ["pending", "cancelled"] } },
      { status: { $in: ["won", "lost"] }, outcomePrice: { $gt: 0 } },
    ],
  };
  if (days) match.createdAt = { $gte: new Date(Date.now() - days * day) };
  if (asset) match.asset = asset;
  const rows = await Signal.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          asset: "$asset",
          status: "$status",
          month: {
            $dateToString: {
              date: "$createdAt",
              timezone: "Asia/Kolkata",
              format: "%Y-%m",
            },
          },
        },
        symbol: { $first: "$symbol" },
        count: { $sum: 1 },
      },
    },
  ]);
  const items = rows.map((r) => ({
    ...r._id,
    count: r.count,
    symbol: r.symbol,
  }));
  function groups(key) {
    const groups = new Map();
    for (const row of items) {
      if (!groups.has(row[key])) groups.set(row[key], []);
      groups.get(row[key]).push(row);
    }
    return [...groups].map(([label, list]) => ({
      label,
      ...summarize(list),
      symbol: key === "asset" ? list[0].symbol : undefined,
    }));
  }
  return {
    ...summarize(items),
    months: groups("month").sort((a, b) => b.label.localeCompare(a.label)),
    assets: groups("asset")
      .sort((a, b) => b.total - a.total)
      .slice(0, 100),
  };
}
module.exports = { Signal, entryWindow, draft, outcome, settle, summarize, analytics };
