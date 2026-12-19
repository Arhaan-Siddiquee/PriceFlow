const { Worker, workerData, parentPort } = require("node:worker_threads");
const { gunzipSync } = require("node:zlib");

function equities(exchange, records) {
  const stocks = new Map();
  for (const r of records) {
    if (
      r?.segment !== exchange + "_EQ" ||
      r.exchange !== exchange ||
      !/^INE[A-Z0-9]{4}01[A-Z0-9]{3}$/.test(r.isin) ||
      r.instrument_key !== r.segment + "|" + r.isin ||
      ![r.trading_symbol, r.name, r.instrument_type].every(
        (s) => typeof s === "string" && s.trim(),
      )
    )
      continue;
    stocks.set(r.instrument_key, {
      id: r.instrument_key,
      symbol: r.trading_symbol,
      name: r.name,
      exchange,
      isin: r.isin,
      series: r.instrument_type,
      code: String(r.exchange_token),
    });
  }
  if (!stocks.size) throw Error("Empty equity directory");
  return [...stocks.values()];
}

async function download(exchange) {
  const response = await fetch(
    "https://assets.upstox.com/market-quote/instruments/exchange/" +
      exchange +
      ".json.gz",
    { signal: AbortSignal.timeout(25000) },
  );
  if (!response.ok) throw Error("Instrument download failed");
  const modified = Date.parse(response.headers.get("last-modified"));
  if (
    !Number.isFinite(modified) ||
    Math.abs(Date.now() - modified) > 7 * 86400000
  )
    throw Error("Invalid directory date");
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    if ((bytes += chunk.length) > 16000000) throw Error("Oversized directory");
    chunks.push(chunk);
  }
  const body = gunzipSync(Buffer.concat(chunks), {
    maxOutputLength: 120000000,
  });
  return equities(exchange, JSON.parse(body));
}

if (parentPort && workerData?.exchange)
  download(workerData.exchange).then((rows) => parentPort.postMessage(rows));

exports.equities = equities;
exports.load = (exchange) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: { exchange } });
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", () => reject(Error("Directory unavailable")));
  });
