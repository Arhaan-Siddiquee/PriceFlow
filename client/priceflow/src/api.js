import { useEffect, useState } from "react";

export async function api(path, body, signal) {
  const timeout = AbortSignal.timeout(35000);
  const res = await fetch(
    (import.meta.env.VITE_API_BASE || "") + "/api/" + path,
    {
      credentials: "include",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      ...(body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    },
  );
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401 && /^\/(admin|client)\//.test(location.pathname))
      location.replace("/signin/" + location.pathname.split("/")[1]);
    throw Error(data.message || "Request failed");
  }
  return data;
}

export function useData(path, delay = 0) {
  const [revision, refresh] = useState(0);
  const [state, set] = useState({});
  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    const timer = setTimeout(
      () =>
        api(path, null, request.signal)
          .then((data) => {
            if (!request.signal.aborted) set({ path, revision, data });
          })
          .catch((e) => {
            if (!request.signal.aborted)
              set({ path, revision, error: e.message });
          }),
      delay,
    );
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [path, revision, delay]);
  const loading =
    !!path && (state.path !== path || state.revision !== revision);
  return {
    ...(loading || !path ? {} : state),
    loading,
    refresh: () => refresh((x) => x + 1),
  };
}

export function useStocks(size = 24) {
  const [search, searchFor] = useState("");
  const [exchange, filter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [id, select] = useState(null);
  const list = useData(
    "stocks?" +
      new URLSearchParams({ q: search.trim(), exchange, page, limit: size }),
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

export async function record(asset, quote) {
  const direction = window.prompt(
    "Manual signal at the displayed close. Expires next weekday at 15:30 IST. Enter CALL or PUT.",
  );
  if (!direction) return;
  try {
    const s = await api("signals", {
      asset,
      reference: quote.date + "@" + quote.close,
      direction: direction.trim().toUpperCase(),
    });
    alert(s.direction + " saved for " + s.symbol + " at ₹" + s.entryPrice);
  } catch (e) {
    alert(e.message);
  }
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
  s.asset.slice(0, 3) +
  " · " +
  s.symbol +
  " · " +
  s.direction +
  " · " +
  s.source;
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
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
