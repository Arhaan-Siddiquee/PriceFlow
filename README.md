# PriceFlow

The React/Vite client and Express/Mongoose server support NSE and BSE equity lookup, daily price charts, and a private manual direction journal. This branch does not place orders or make automated forecasts.

## Run locally

Use Node 22.12+ and a running MongoDB instance. The verification environment used Node 24 and MongoDB 7. From the repository root, run the server in one terminal.

```sh
cd server
npm ci
cp -n .env.example .env
npm start
```

Set MONGO_URI in server/.env for your database. Optional ADMIN_EMAIL and ADMIN_PASSWORD (12–128 characters) enable an operator account. Public admin signup is blocked. Never reuse any credentials that were committed in the original repository. Rotate any real secrets previously tracked in server/.env.

In a second terminal, start the frontend.

```sh
cd client/priceflow
npm ci
npm run dev
```

Open http://localhost:5173. Use the stock finder to carry a symbol and exchange through login or signup. The clock cycles through time zones. Drag the globe, focus it and use arrow keys, or press Home to reset its orientation. The pause control and the system reduced-motion preference limit animation.

Sign up with a password of 10–128 characters. Select **Stocks** and press / to search by symbol, company, exchange code or ISIN. Choose a listing to view its completed daily candles. Hover, drag or use the arrow keys to inspect individual bars, or switch to a line chart. Choose **CALL** or **PUT**, then **Record signal** to save a manual prediction against the latest close. Use **Signals** for history, filtering the current page, PDF export and cancellation. Admin users can see their journal under Dashboard and charts under Pricing. Use **Sign out** in the header to end your session.

For production set NODE_ENV=production, use HTTPS and set CLIENT_ORIGIN to the exact frontend origin, without a trailing slash. Serve the built SPA with history fallback and proxy /api to the server (default port 5000). For a separate same-site backend set VITE_API_BASE to its origin at build time. Keep credentials server-side. Cookies are HttpOnly, SameSite Strict and secure in production. Sessions expire after eight hours. Rate limits and market caches are per process. Configure shared limits before scaling horizontally.

## Data and scope

The baseline at 0bafb4c had a drug pricing model, an unmounted controller, openFDA requests, fabricated prices and reports, placeholder login and no trading algorithm, signal records or tests. The legacy collection is untouched. Orders and compliance remain isolated, explicitly labelled demos. They never enter market data or performance reports.

* Upstox [instrument files](https://upstox.com/developer/api-documentation/instruments/) are loaded by exchange in worker threads and cached for an hour. Coverage is the provider's NSE_EQ and BSE_EQ entries matching the Indian ordinary equity ISIN pattern (INE prefix and 01 security type). A dual listing has two keys. ETFs, bonds, derivatives, indices and instruments outside that filter are excluded. Search results report missing exchanges.
* [Daily history](https://upstox.com/developer/api-documentation/announcements/enhanced-historical-candle-data-apis-v3/) covers the preceding 100 calendar days on demand. Data is cached for five minutes. Prices are historical INR closes. Access succeeded without a token during testing. Set UPSTOX_ACCESS_TOKEN if required. Check the [provider usage terms](https://upstox.com/developer/api-documentation/api-usage-policy/) before making data available to other users.
* The daily rule is an implementation choice. The reference is the most recent completed, positive-volume daily close. Entries open at 16:00 IST once available and close at 09:15 IST on the next weekday. Expiry is 15:30 IST that weekday. Weekend dates are skipped. There is no special-session or holiday calendar. Reference prices are not fills. The app does not adjust for corporate actions independently.
* At most one manual signal per account, listing and reference day, including cancellations. The server sets timestamps, source and prices. Before expiry the owner may cancel. Settlement runs at startup and every 30 seconds in batches of five, with database leases and retries. Only the exact expiry candle can resolve the signal. An increase wins CALL and a decrease wins PUT. Flat closes cancel. A missing candle gets 48 hours and provider errors get seven days before cancellation. Downtime exceeding the history window may leave outcomes unavailable.
* Accuracy is wins divided by wins plus losses, or null without resolved results. Month grouping uses creation time in IST. No synthetic, backtested or automatic entries are accepted. Results describe the user's journal, with no independently verified strategy performance.

## API and verification

Auth endpoints accept JSON email, password and role at POST /api/auth/signup and /api/auth/signin. GET /api/session and POST /api/logout manage the session. Send JSON with POST requests, including an empty object for logout or cancellation. All data requests require the session cookie.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/stocks | exchange ALL, NSE or BSE, q, page and limit up to 100 |
| GET | /api/stocks/:id | URL-encoded provider key and daily OHLCV |
| POST | /api/signals | asset and direction, optional reference in YYYY-MM-DD@price format for stale selection detection |
| GET | /api/signals | Latest 50 records, optional before cursor using the last ID |
| POST | /api/signals/:id/cancel | Cancel a pending, unexpired record |
| GET | /api/analytics | Optional days 0, 30, 90 or 365 and asset key. Returns totals, monthly and top 100 asset groups |

Run npm test in server. Set TEST_MONGO_URI to a disposable local MongoDB instance to include the HTTP integration test. It creates and drops a randomly named test database. The automated tests use fixtures exclusively in tests. Run npm run lint and npm run build in client/priceflow. No new runtime dependencies are required.
