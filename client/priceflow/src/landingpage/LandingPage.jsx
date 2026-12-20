import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChartCandlestick,
  ChevronDown,
  ChevronRight,
  Clock3,
  Globe2,
  Menu,
  Pause,
  Play,
  Search,
  X,
  Radio,
  BookOpen,
} from "lucide-react";
import Navbar from "./Navbar";
import Globe from "./Globe";
import { useData } from "../api";
import "./landing.css";

const tour = [
  {
    name: "Markets",
    icon: ChartCandlestick,
    title: "Explore Indian stocks",
    text: "Search by company, symbol or ISIN. Compare NSE and BSE listings separately, then select a stock to see its latest available daily close in rupees.",
  },
  {
    name: "Signals",
    icon: Radio,
    title: "Record your market call",
    text: "Pick CALL for a rise or PUT for a fall. Your journal records the closing price and checks the outcome against the next weekday’s close. No orders are placed.",
  },
  {
    name: "Analytics",
    icon: ChartNoAxesCombined,
    title: "Review your results",
    text: "Compare wins and losses by stock or month. Accuracy uses resolved calls only. Pending signals, cancellations and flat closes stay out of the calculation.",
  },
  { name: "FAQ", icon: BookOpen, title: "Common questions", text: "" },
];
const questions = [
  [
    "Are prices live?",
    "PriceFlow uses completed daily candles from Upstox. The clock shows local time, not a streaming quote.",
  ],
  [
    "When can I add a signal?",
    "After the daily close becomes available from 4:00 pm IST until 9:15 am on the next weekday. Missing expiry closes are never replaced with a later price.",
  ],
  [
    "Can I trade here?",
    "No. PriceFlow is a private journal for manual price predictions. It does not execute trades or generate financial advice.",
  ],
  [
    "Where do I find my history?",
    "Sign in and choose Signals in your workspace to review, cancel or export your calls.",
  ],
];
const companies = [
  ["RELIANCE", "Reliance"],
  ["TCS", "tcs"],
  ["HDFCBANK", "HDFC BANK"],
  ["INFY", "Infosys"],
  ["ITC", "ITC"],
  ["BHARTIARTL", "airtel"],
];
const zones = [
  ["Mumbai", "IST", "Asia/Kolkata"],
  ["New York", "ET", "America/New_York"],
  ["London", "UK", "Europe/London"],
  ["Tokyo", "JST", "Asia/Tokyo"],
];
function Clock() {
  const [time, set] = useState(new Date());
  const [idx, switchZone] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [city, code, timeZone] = zones[idx];
  const value = time.toLocaleTimeString("en-GB", { timeZone, hour12: false });
  return (
    <button
      className="glass clock"
      title="Change time zone"
      onClick={() => switchZone((idx + 1) % zones.length)}
    >
      <span className="eyebrow">
        <Clock3 size={14} />
        Market clock{" "}
        <span className="live">
          <i />
          {code}
        </span>
      </span>
      <strong key={idx}>
        {value.slice(0, 5)}
        <small>:{value.slice(6)}</small>
      </strong>
      <span className="clockDate">
        {city} ·{" "}
        {time.toLocaleDateString("en-GB", {
          timeZone,
          weekday: "short",
          day: "numeric",
          month: "short",
        })}
        <ChevronRight size={13} />
      </span>
      <span className="ticks" aria-hidden>
        {Array.from({ length: 60 }, (_, i) => (
          <i key={i} className={i <= time.getSeconds() ? "lit" : ""} />
        ))}
      </span>
    </button>
  );
}
export default function LandingPage() {
  const [paused, pause] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [current, show] = useState(0);
  const [exchange, change] = useState("NSE");
  const [symbol, choose] = useState("RELIANCE");
  const [menu, toggle] = useState(false);

  const modal = useRef(),
    input = useRef(),
    hero = useRef();
  const navigate = useNavigate();
  const { data } = useData("session");
  const role = data?.role;
  const enter = (path = "", query = "") =>
    role ? "/" + role + "/" + (path || "dashboard") + query : "/signin/client" + query;
  const goStock = () =>
    navigate(
      enter(
        role === "admin" ? "pricelist" : "products",
        "?" + new URLSearchParams({ q: symbol.trim(), exchange }),
      ),
    );
  const open = (index) => {
    toggle(false);
    show(index);
    modal.current.showModal();
  };
  const item = tour[current];
  const point = (e) => {
    if (paused || e.pointerType === "touch") return;
    const x = e.clientX / window.innerWidth - 0.5,
      y = e.clientY / window.innerHeight - 0.5;
    hero.current.style.setProperty("--x", x * 26 + "px");
    hero.current.style.setProperty("--y", y * 16 + "px");
  };
  const pick = (s) => {
    choose(s);
    input.current.focus({ preventScroll: true });
    if (window.innerWidth <= 800)
      input.current.scrollIntoView({ block: "center", behavior: paused ? "auto" : "smooth" });
  };
  return (
    <main ref={hero} className={"landing" + (paused ? " still" : "")} onPointerMove={point}>
      <div className="light" />
      <div className="dust" />
      <header className="top">
        <Navbar />
        <nav className={menu ? "tabs expanded" : "tabs"} aria-label="Main navigation">
          <button
            className="active"
            onClick={() => {
              toggle(false);
              window.scrollTo({ top: 0 });
              choose("RELIANCE");
              change("NSE");
            }}
          >
            Home
          </button>
          {tour.map(({ name }, i) => (
            <button key={name} onClick={() => open(i)}>
              {name}
              {i === 3 && <ChevronDown size={13} />}
            </button>
          ))}
        </nav>
        <div className="entry">
          {!role && (
            <Link className="login" to="/signin/client">
              Log in
            </Link>
          )}
          <Link className="lime" to={role ? enter() : "/signup/client"}>
            {role ? "Dashboard" : "Sign up free"} <ArrowRight />
          </Link>
          <button
            className="menuBtn"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <Globe paused={paused} />
      <section className="headline">
        <button className="badge" onClick={() => open(0)}>
          <span className="beacon" /> NSE & BSE <span>·</span> Indian equities
        </button>
        <h1 aria-label="PriceFlow">
          {[..."PRICEFLOW"].map((l, i) => (
            <span aria-hidden key={i} style={{ "--i": i }}>
              {l}
            </span>
          ))}
        </h1>
        <p>
          Track Indian stocks, log your signals and
          <br />
          measure every market call.
        </p>
        <div className="actions">
          <Link
            className="lime"
            to={role ? enter(role === "admin" ? "pricelist" : "products") : "/signup/client"}
          >
            Explore markets <ArrowRight />
          </Link>
          <button className="secondary" onClick={() => open(0)}>
            <span>
              <Play size={11} fill="currentColor" />
            </span>
            How it works
          </button>
        </div>
      </section>
      <div className="panels">
        <Clock />
        <form
          className="glass finder"
          onSubmit={(e) => {
            e.preventDefault();
            if (symbol.trim()) goStock();
          }}
        >
          <label className="eyebrow" htmlFor="stock">
            <Search size={14} />
            Stock finder <ArrowUpRight size={15} />
          </label>
          <div className="query">
            <input
              id="stock"
              ref={input}
              autoComplete="off"
              maxLength="100"
              required
              placeholder="Symbol"
              value={symbol}
              onFocus={(e) => e.target.select()}
              onChange={(e) => choose(e.target.value.toUpperCase())}
            />
            <label>
              <select aria-label="Exchange" value={exchange} onChange={(e) => change(e.target.value)}>
                <option>NSE</option>
                <option>BSE</option>
              </select>
              <ChevronDown size={12} />
            </label>
          </div>
          <button className="lime" disabled={!symbol.trim()}>
            View stock
            <ArrowRight />
          </button>
        </form>
      </div>
      <div className="worldTools">
        <button
          aria-label={paused ? "Resume motion" : "Pause motion"}
          title={paused ? "Resume motion" : "Pause motion"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>
        <span>
          <Globe2 size={13} /> Drag to rotate
        </span>
      </div>
      <footer className="quick">
        <div>Stock shortcuts</div>
        <div className="companies">
          {companies.map(([s, label]) => (
            <button className={s} key={s} title={"Select " + s} onClick={() => pick(s)}>
              {s === "RELIANCE" && (
                <svg width="26" height="26" viewBox="0 0 32 32" fill="currentColor">
                  <path d="M29 18A14 14 0 1 1 14 3C2 12 25 14 18 28c8-11-6-15 1-26 1 9 10 9 10 16" />
                </svg>
              )}
              {s === "HDFCBANK" && <i />}
              {s === "BHARTIARTL" && (
                <svg width="28" height="26" viewBox="0 0 30 28" fill="currentColor">
                  <path d="M3 8C13 0 33-1 27 10S8 30 4 23c-3-6 14-15 17-12-9 2-16 14-8 9C32 5 17 7 5 12 1 13 0 11 3 8" />
                </svg>
              )}
              {label}
            </button>
          ))}
        </div>
      </footer>
      <dialog
        ref={modal}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <article key={current}>
          <button className="close" aria-label="Close" onClick={() => modal.current.close()}>
            <X size={19} />
          </button>
          <div className="eyebrow">
            <item.icon size={18} />
            {item.name}
          </div>
          <h2>{item.title}</h2>
          {current === 3 ? (
            questions.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))
          ) : (
            <>
              <p>{item.text}</p>
              <div className="steps">
                {tour.slice(0, 3).map(({ name }, i) => (
                  <button key={name} className={current === i ? "selected" : ""} onClick={() => show(i)}>
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
          <button
            className="lime"
            onClick={() =>
              current < 2 ? show(current + 1) : navigate(role ? enter() : "/signup/client")
            }
          >
            {current < 2 ? "Next" : role ? "Open dashboard" : "Get started"} <ArrowRight />
          </button>
        </article>
      </dialog>
    </main>
  );
}
