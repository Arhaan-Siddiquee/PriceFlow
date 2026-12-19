const catalog = require("./catalog");
const day = 86400000;
const ist = (now) => new Date(now + 19800000).toISOString().slice(0, 10);
const closeTime = (date) => Date.parse(date + "T15:30:00+05:30");
function fail(status, message) {
  throw Object.assign(Error(message), { http: status });
}

function candles(payload, now) {
  if (payload?.status !== "success" || !Array.isArray(payload.data?.candles))
    fail(502, "Invalid candle feed");
  const rows = new Map();
  for (const row of payload.data.candles) {
    if (!Array.isArray(row)) fail(502, "Invalid candle");
    const [time, open, high, low, close, volume] = row;
    const date = String(time).slice(0, 10);
    if (
      time !== date + "T00:00:00+05:30" ||
      !Number.isFinite(Date.parse(time)) ||
      ist(Date.parse(time)) !== date ||
      date > ist(now) ||
      rows.has(date) ||
      ![open, high, low, close].every((v) => Number.isFinite(v) && v > 0) ||
      high < Math.max(open, close) ||
      low > Math.min(open, close) ||
      !Number.isSafeInteger(volume) ||
      volume < 0
    )
      fail(502, "Invalid daily OHLCV");
    if (closeTime(date) + 30 * 60000 <= now && volume)
      rows.set(date, { date, open, high, low, close, volume });
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function createMarket(load = catalog.load, request = fetch) {
  const cache = new Map();
  let requests = [],
    blockedUntil = 0;
  function cached(key, ttl, work) {
    const hit = cache.get(key);
    if (hit && hit.until > Date.now()) return hit.promise;
    if (cache.size >= 512) cache.delete(cache.keys().next().value);
    const entry = { until: Infinity };
    entry.promise = Promise.resolve()
      .then(work)
      .then((data) => {
        entry.until = Date.now() + ttl;
        return data;
      })
      .catch((err) => {
        entry.until = Date.now() + 30000;
        if (err.http) throw err;
        fail(503, "Market provider unavailable");
      });
    cache.set(key, entry);
    return entry.promise;
  }
  const directory = (exchange) =>
    cached(exchange, 3600000, async () => {
      const rows = await load(exchange);
      return rows.sort((a, b) => a.symbol.localeCompare(b.symbol));
    });
  async function lookup(id) {
    if (
      typeof id !== "string" ||
      !/^(NSE|BSE)_EQ\|INE[A-Z0-9]{4}01[A-Z0-9]{3}$/.test(id)
    )
      fail(400, "Invalid instrument");
    return (
      (await directory(id.slice(0, 3))).find((s) => s.id === id) ||
      fail(404, "Unknown instrument")
    );
  }
  function history(id, now = Date.now()) {
    const end = ist(now);
    const start = ist(now - 100 * day);
    return cached(
      id + end + (now >= closeTime(end) + 1800000),
      300000,
      async () => {
        const stamp = Date.now();
        requests = requests.filter((t) => stamp - t < 1800000);
        if (
          stamp < blockedUntil ||
          requests.length >= 1800 ||
          requests.filter((t) => stamp - t < 60000).length >= 120 ||
          requests.filter((t) => stamp - t < 1000).length >= 5
        )
          fail(429, "Market data busy. Retry later.");
        requests.push(stamp);
        const headers = { Accept: "application/json" };
        if (process.env.UPSTOX_ACCESS_TOKEN)
          headers.Authorization = "Bearer " + process.env.UPSTOX_ACCESS_TOKEN;
        const url =
          "https://api.upstox.com/v3/historical-candle/" +
          encodeURIComponent(id) +
          "/days/1/" +
          end +
          "/" +
          start;
        const res = await request(url, {
          headers,
          signal: AbortSignal.timeout(15000),
        });
        if (res.status === 429) {
          blockedUntil =
            stamp +
            Math.max(60, Number(res.headers.get("retry-after")) || 60) * 1000;
          fail(429, "Provider rate limit");
        }
        if (!res.ok) fail(502, "Historical data unavailable");
        const chunks = [];
        let length = 0;
        for await (const chunk of res.body) {
          length += chunk.length;
          if (length > 256000) fail(502, "Oversized response");
          chunks.push(chunk);
        }
        return candles(JSON.parse(Buffer.concat(chunks).toString()), now);
      },
    );
  }
  return { directory, lookup, history };
}
module.exports = { day, ist, closeTime, fail, candles, createMarket };
