import { useEffect, useState } from "react";

const base = (import.meta.env?.VITE_API_BASE || "").trim().replace(/\/+$/, "").replace(/\/api$/, "");
function temporary(message) {
  return Object.assign(Error(message), { retryable: true });
}

export async function api(path, body, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, 35000);
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    const res = await fetch(base + "/api/" + path, {
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json", ...(body && { "Content-Type": "application/json" }) },
      signal: controller.signal,
      ...(body && {
        method: "POST",
        body: JSON.stringify(body),
      }),
    });
    const data = await res.json().catch(() => {
      if (res.status === 429) throw Error("Too many requests. Try again in a minute.");
      if (res.status === 403) throw Error("The request was blocked. Check your network and browser settings.");
      if (res.status >= 400 && res.status < 500) throw Error("API request failed (HTTP " + res.status + ").");
      throw temporary("The server returned an unexpected response (HTTP " + res.status + "). Try again shortly.");
    });
    if (!res.ok) {
      const role = globalThis.location?.pathname.match(/^\/(admin|client)(?:\/|$)/i)?.[1];
      if (res.status === 401 && role && !path.startsWith("auth/"))
        location.replace("/signin/" + role.toLowerCase() + location.search);
      if ([502, 503, 504].includes(res.status) && !path.startsWith("auth/"))
        throw temporary(data?.message || "Service temporarily unavailable.");
      throw Error(data?.message || "Request failed");
    }
    return data;
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (controller.signal.aborted) throw temporary("The server took too long to respond. Please retry.");
    if (error instanceof TypeError) {
      if (navigator.onLine === false) throw Error("You’re offline. Reconnect and try again.");
      throw temporary("Couldn’t reach PriceFlow. Check your connection and try again.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export function useData(path, delay = 0) {
  const [revision, refresh] = useState(0);
  const [state, set] = useState({});
  useEffect(() => {
    if (!path) {
      set({});
      return;
    }
    const request = new AbortController();
    const timer = setTimeout(
      () =>
        api(path, null, request.signal)
          .then((data) => {
            if (!request.signal.aborted) set({ path, revision, data });
          })
          .catch((e) => {
            if (!request.signal.aborted) set({ path, revision, error: e.message });
          }),
      delay,
    );
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [path, revision, delay]);
  const loading = !!path && (state.path !== path || state.revision !== revision);
  return {
    ...(loading || !path ? {} : state),
    loading,
    refresh: () => refresh((x) => x + 1),
  };
}

export function useStocks(size = 24) {
  const query = new URLSearchParams(location.search);
  const [search, searchFor] = useState((query.get("q") || "").slice(0, 100));
  const [exchange, filter] = useState(
    ["NSE", "BSE"].includes(query.get("exchange")) ? query.get("exchange") : "ALL",
  );
  const [page, setPage] = useState(1);
  const [id, select] = useState(null);
  const list = useData(
    "stocks?" + new URLSearchParams({ q: search.trim(), exchange, page, limit: size }),
    250,
  );
  const detail = useData(id ? "stocks/" + encodeURIComponent(id) : null);
  const candles = detail.data?.candles || [];
  const selected = detail.data?.stock;
  const total = list.data?.total || 0;
  const missing = list.data?.unavailable.join(", ");
  const reset = () => {
    select(null);
    setPage(1);
  };
  return {
    search,
    setSearch: (v) => {
      reset();
      searchFor(v);
    },
    exchange,
    setExchange: (v) => {
      reset();
      filter(v);
    },
    items: list.data?.items || [],
    page,
    pages: Math.ceil(total / size),
    total,
    changePage: (n) => {
      select(null);
      setPage(n);
    },
    select,
    selected,
    candles,
    entry: detail.data?.entry,
    last: candles.at(-1),
    loading: list.loading || detail.loading,
    refresh: () => {
      list.refresh();
      detail.refresh();
    },
    error:
      list.error ||
      detail.error ||
      (selected && !candles.length
        ? "No completed candles available."
        : missing
          ? missing + " unavailable. Results are partial."
          : list.data && !total
            ? "No matching stocks."
            : ""),
  };
}

export async function logout() {
  if (!confirm("Sign out of PriceFlow?")) return;
  try {
    await api("logout", {});
    location.replace("/");
  } catch (e) {
    alert(e.message);
  }
}

export const pct = (value) => (value == null ? "—" : value + "%");
export const timestamp = (date) =>
  new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
export const title = (s) =>
  s.asset.slice(0, 3) + " · " + s.symbol + " · " + s.direction + " · " + s.source;
export const details = (s) =>
  "₹" +
  s.entryPrice +
  " (" +
  s.entryDate +
  ") → " +
  (s.outcomePrice ? "₹" + s.outcomePrice : "—") +
  " · " +
  s.status +
  (s.reason ? " · " + s.reason : "");

export async function cancel(s, refresh) {
  if (!confirm("Cancel " + title(s) + "?")) return;
  try {
    await api("signals/" + s._id + "/cancel", {});
    refresh();
  } catch (e) {
    alert(e.message);
  }
}

export function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
