import { lazy, Suspense, useState, useRef, useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import PropTypes from "prop-types";
import {
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  Search,
  X,
  ChartCandlestick,
  ChartLine,
  Layers,
} from "lucide-react";
import { api, useStocks } from "./api";
import StockPages from "./StockPages";
const StockDashboard = lazy(() => import("./StockDashboard"));
const money = (n) =>
  "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function History({ stock, rows, role, entry, refresh }) {
  const [limit, setLimit] = useState(30),
    [index, inspect] = useState(null),
    [line, switchChart] = useState(false);
  const [direction, choose] = useState(""),
    [error, notify] = useState(""),
    [busy, wait] = useState(false),
    [done, finish] = useState(false);
  const data = rows.slice(-limit);
  const position = index === null ? data.length - 1 : Math.min(index, data.length - 1);
  const item = data[position],
    last = data.at(-1);
  const high = Math.max(...data.map((d) => d.high)),
    low = Math.min(...data.map((d) => d.low));
  const unit = 600 / data.length;
  const y = (price) => (high === low ? 90 : 12 + (156 * (high - price)) / (high - low));
  const x = (i) => (i + 0.5) * unit;
  async function save() {
    if (!direction || busy) return;
    wait(true);
    notify("");
    try {
      await api("signals", { asset: stock.id, reference: last.date + "@" + last.close, direction });
      finish(true);
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="row priceRow">
        <b>{money(item.close)}</b>
        <span>{item.date} · IST</span>
      </div>
      <div className="row">
        <div className="switcher">
          {[10, 30, 100].map((n) => (
            <button
              key={n}
              aria-pressed={limit === n}
              onClick={() => {
                setLimit(n);
                inspect(null);
              }}
            >
              {n === 100 ? "All" : n + " bars"}
            </button>
          ))}
        </div>
        <button className="iconBtn" aria-label="Switch chart type" onClick={() => switchChart(!line)}>
          {line ? <ChartCandlestick /> : <ChartLine />}
        </button>
      </div>
      <svg
        className="candles"
        viewBox="0 0 600 180"
        preserveAspectRatio="none"
        role="slider"
        aria-label="Inspect daily OHLC"
        aria-valuemin={0}
        aria-valuemax={data.length - 1}
        aria-valuenow={position}
        aria-valuetext={item.date + " close " + money(item.close)}
        tabIndex={0}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          inspect(Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * data.length)));
        }}
        onPointerLeave={() => inspect(null)}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            inspect(Math.min(data.length - 1, Math.max(0, position + (e.key === "ArrowLeft" ? -1 : 1))));
          }
        }}
      >
        {[12, 51, 90, 129, 168].map((v) => (
          <path key={v} d={"M0 " + v + "H600"} stroke="#ffffff15" strokeDasharray="4 4" />
        ))}
        <path d={"M" + x(position) + " 0V180"} stroke="#ffffff64" strokeDasharray="3 3" />
        {line ? (
          <>
            <polyline
              className="trace"
              pathLength={1}
              points={data.map((d, i) => x(i) + "," + y(d.close)).join(" ")}
              fill="none"
              stroke="#c2fb74"
              strokeWidth="2.5"
            />
            <circle cx={x(position)} cy={y(item.close)} r="5" fill="white" />
          </>
        ) : (
          data.map((d, i) => (
            <g
              key={d.date}
              fill={d.open > d.close ? "#ff8799" : "#c2fb74"}
              opacity={position === i ? 1 : 0.78}
            >
              <rect
                x={x(i) - 0.7}
                y={y(d.high)}
                width="1.4"
                height={Math.max(1, y(d.low) - y(d.high))}
              />
              <rect
                x={x(i) - unit * 0.28}
                y={y(Math.max(d.open, d.close))}
                height={Math.max(2, Math.abs(y(d.open) - y(d.close)))}
                width={unit * 0.56}
                rx="1"
              />
            </g>
          ))
        )}
      </svg>
      <div className="row readout">
        {["open", "high", "low", "close"].map((k) => (
          <div key={k}>
            {k}
            <strong>{money(item[k])}</strong>
          </div>
        ))}
      </div>
      <div className="ticket">
        {done ? (
          <Link className="lime" to={role === "client" ? "/client/invoices" : "/admin/dashboard"}>
            Signal saved · View journal <ArrowUpRight />
          </Link>
        ) : entry?.open === false ? (
          <>
            <p role="status">{entry.reason}</p>
            <button className="lime" onClick={refresh}>Refresh</button>
          </>
        ) : (
          <>
            <strong>Manual signal</strong>
            <p>
              Reference {money(last.close)} on {last.date}. Expires next weekday at 15:30 IST.
            </p>
            <div className="row choices">
              {["CALL", "PUT"].map((d) => (
                <button key={d} disabled={busy} aria-pressed={d === direction} onClick={() => choose(d)}>
                  {d === "CALL" ? <ArrowUpRight /> : <ArrowDownRight />}
                  {d}
                </button>
              ))}
              <button className="lime" disabled={!direction || busy} onClick={save}>
                {busy ? "Saving…" : "Record signal"}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </div>
    </>
  );
}
History.propTypes = { entry: PropTypes.object, refresh: PropTypes.func, stock: PropTypes.object, rows: PropTypes.array, role: PropTypes.string };

export default function Markets() {
  const { pathname } = useLocation();
  const role = pathname.split("/")[1],
    pricing = pathname.endsWith("pricing");
  const market = useStocks(18);
  const [overview, toggle] = useState(false);
  const [stock, setStock] = useState(null);
  const detail = useRef(),
    field = useRef();
  const { items, loading, error, selected, last, candles } = market;
  useEffect(() => {
    const shortcut = (e) => {
      if (e.key === "/" && !detail.current.open && document.activeElement !== field.current) {
        e.preventDefault();
        field.current.focus();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function open(s) {
    market.select(s.id);
    setStock(s);
    detail.current.showModal();
  }
  return (
    <section className="markets">
      <div className="row directory">
        <div>
          <div className="eyebrow">
            <ChartCandlestick size={17} /> NSE & BSE · Daily closes
          </div>
          <h1>{pricing ? "Price history" : "Stock directory"}</h1>
        </div>
        <div className="row">
          <button className="iconBtn" onClick={() => toggle(!overview)}>
            <Layers size={17} />
            {overview ? "Directory" : "Overview"}
          </button>
          <button className="iconBtn" aria-label="Refresh prices" onClick={market.refresh}>
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      <div className="row tools">
        <div className="field">
          <Search size={18} />
          <input
            ref={field}
            aria-label="Search stocks"
            placeholder="Company, symbol, code or ISIN"
            value={market.search}
            maxLength={100}
            onChange={(e) => market.setSearch(e.target.value)}
          />
          {market.search ? (
            <button
              aria-label="Clear search"
              onClick={() => {
                market.setSearch("");
                field.current.focus();
              }}
            >
              <X size={16} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <div className="switcher">
          {["ALL", "NSE", "BSE"].map((e) => (
            <button key={e} aria-pressed={market.exchange === e} onClick={() => market.setExchange(e)}>
              {e === "ALL" ? "All stocks" : e}
            </button>
          ))}
        </div>
      </div>
      {error && !stock && <p role="status">{error}</p>}
      {loading && !stock && <div className="startup">Fetching listings…</div>}
      {overview ? (
        <Suspense fallback="Loading…">
          <StockDashboard stocks={items} total={market.total} />
        </Suspense>
      ) : (
        <div className="listings">
          {items.map((s, i) => (
            <button
              key={s.id}
              className="tile"
              style={{ "--i": i }}
              onPointerMove={(e) => {
                const el = e.currentTarget,
                  b = el.getBoundingClientRect();
                el.style.setProperty("--u", (e.clientX - b.x) / b.width);
                el.style.setProperty("--v", (e.clientY - b.y) / b.height);
              }}
              onClick={() => open(s)}
            >
              <span className="row">
                <strong>{s.symbol}</strong>
                <ArrowUpRight size={20} />
              </span>
              <span>{s.name}</span>
              <span className="row bottomLine">
                <em>
                  {s.exchange} · {s.series}
                </em>
                {selected?.id === s.id && last ? money(last.close) : s.isin}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="pages">
        <StockPages market={market} />
      </div>
      <dialog
        ref={detail}
        className="stockModal"
        onClose={() => setStock(null)}
        onClick={(e) => {
          if (e.target === detail.current) detail.current.close();
        }}
      >
        {stock && (
          <article>
            <button className="close" aria-label="Close" onClick={() => detail.current.close()}>
              <X size={18} />
            </button>
            <div className="eyebrow">
              {stock.exchange} · {stock.series} · {stock.code}
            </div>
            <h2>{stock.symbol}</h2>
            <p>
              {stock.name} · {stock.isin}
            </p>
            {selected?.id === stock.id && last ? (
              <History entry={market.entry} refresh={market.refresh} stock={stock} rows={candles} role={role} />
            ) : loading ? (
              <div className="startup">Fetching daily closes…</div>
            ) : (
              <button className="iconBtn" onClick={market.refresh}>
                {error || "No data"} · Retry
              </button>
            )}
          </article>
        )}
      </dialog>
    </section>
  );
}
