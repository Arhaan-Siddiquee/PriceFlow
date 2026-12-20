import { authenticate } from "../authRequest";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { api } from "../api";
import Navbar from "./Navbar";
import Globe from "./Globe";

export default function Auth() {
  const { pathname, search } = useLocation();
  const route = pathname.toLowerCase().replace(/\/+$/, "");
  const signup = route.startsWith("/signup"),
    admin = route.endsWith("/admin");
  const [visible, see] = useState(false),
    [busy, wait] = useState(false),
    [error, setError] = useState("");
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const navigate = useNavigate();
  const next = new URLSearchParams(search).has("q");
  async function submit(e) {
    e.preventDefault();
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    wait("Connecting…");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const role = await authenticate(
        api, signup ? "signup" : "signin", { ...body, role: admin ? "admin" : "client" },
        controller.signal, () => wait("Waiting for server…"),
      );
      if (controller.signal.aborted) return;
      navigate("/" + role + "/" + (next ? (admin ? "pricelist" : "products") + search : "dashboard"), {
        replace: true,
      });
    } catch (e) {
      if (controller.signal.aborted) return;
      request.current = null;
      setError(e.name === "TimeoutError" ? "Server startup timed out. Please try again." : e.message);
      wait(false);
    }
  }
  return (
    <main className="access">
      <div className="light" />
      <div className="dust" />
      <Globe paused={matchMedia("(prefers-reduced-motion: reduce)").matches} />
      <Navbar />
      <form className="accessCard" onSubmit={submit}>
        <div className="eyebrow">
          <ShieldCheck size={16} />
          {admin ? "Administrator" : "Personal workspace"}
        </div>
        <h1>{signup ? "Create account" : admin ? "Admin login" : "Welcome back"}</h1>
        {next && <p>Continue to your stock search after {signup ? "signup" : "login"}.</p>}
        {!signup && (
          <div className="switcher">
            {["client", "admin"].map((r) => (
              <Link
                key={r}
                to={"/signin/" + r + search}
                aria-current={route.endsWith(r) ? "page" : undefined}
              >
                {r === "admin" ? "Admin" : "Client"}
              </Link>
            ))}
          </div>
        )}
        <label htmlFor="mail">Email</label>
        <div className="field">
          <Mail size={18} />
          <input
            id="mail"
            type="email"
            name="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </div>
        <label htmlFor="pass">Password</label>
        <div className="field">
          <LockKeyhole size={18} />
          <input
            id="pass"
            type={visible ? "text" : "password"}
            name="password"
            minLength={10}
            maxLength={128}
            placeholder="At least 10 characters"
            autoComplete={signup ? "new-password" : "current-password"}
            required
          />
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => see(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={!!busy} className="lime">
          {busy || (signup ? "Create account" : "Log in")}
          <ArrowRight />
        </button>
        <p>
          {signup ? "Already registered? " : "New to PriceFlow? "}
          <Link to={(signup ? "/signin/client" : "/signup/client") + search}>
            {signup ? "Log in" : "Sign up free"}
          </Link>
        </p>
      </form>
    </main>
  );
}
