# PriceFlow

The React/Vite client and Express/Mongoose server support NSE and BSE equity lookup, daily price charts, and a private manual direction journal. This branch does not place orders or make automated forecasts.

## Run locally

From the repository root, choose one setup.

**Docker Compose** starts the web app, API and a private MongoDB 7 instance with a persistent volume.

```sh
docker compose up --build
```

**Node 22.12+ and MongoDB** uses a running local MongoDB at `mongodb://127.0.0.1:27017/priceflow` by default. For Atlas or an existing database, set `MONGO_URI` in `server/.env` before starting.

```sh
npm run setup
npm run dev
```

Open [PriceFlow](http://localhost:5000). The Express server serves the built frontend and API together. Once built, run `npm start` to restart. For frontend hot reload, run `npm run dev --prefix client/priceflow` in a second terminal and use http://localhost:5173. Leave `VITE_API_BASE` blank for both options.

## Login and troubleshooting

* Create a [client account](http://localhost:5000/signup/client) first. Choose **Client** when signing back in. Accounts and journals belong to the selected database. A fresh Compose volume starts empty and is independent of any existing local or hosted database.
* Admin login requires `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12–128 characters). Set both in `server/.env` for Node or the root `.env` for Compose and restart the app. Public admin registration is disabled. Never commit these values. Rotate any credentials previously tracked in the original repository.
* Check [API readiness](http://localhost:5000/api/health). A ready database returns `{"ready":true}`. If the server exits, verify the MongoDB connection and port. A static frontend alone cannot handle login.
* Use the same hostname throughout login and allow cookies. If a deployed client gets an origin error, check the exact protocol, host and port in `CLIENT_ORIGIN`. After ten authentication requests in one minute from one IP, wait for the next window.

## Using PriceFlow

Use the stock finder to carry a symbol and exchange through login or signup. The clock cycles through time zones. Drag the globe, focus it and use arrow keys, or press Home to reset its orientation. The pause control and the system reduced-motion preference limit animation.

Sign up with a password of 10–128 characters. Select **Stocks** and press / to search by symbol, company, exchange code or ISIN. Choose a listing to view its completed daily candles. Hover, drag or use the arrow keys to inspect individual bars, or switch to a line chart. Choose **CALL** or **PUT**, then **Record signal** to save a manual prediction against the latest close. Use **Signals** for history, filtering the current page, PDF export and cancellation. Admin users can see their journal under Dashboard and charts under Pricing. Use **Sign out** in the header to end your session.

## Deploy on Render

[Deploy to Render](https://render.com/deploy?repo=https://github.com/Arhaan-Siddiquee/PriceFlow)

The Blueprint uses the root Dockerfile to serve the client and API from one HTTPS origin in Singapore. It runs the free web service plan. Deploys are manual so you can review each release.

1. Prepare an Atlas cluster and a database user with read and write access to the priceflow database. Enter its connection string as the Render secret `MONGO_URI`, with `/priceflow` before the query string. Use a URL-encoded password. Keep the URI out of Git and client settings.
2. Allow the service's outbound IP ranges in the Atlas project's network access list. If the first startup failed while access was pending, redeploy after Atlas applies the changes.
3. Check `/api/health` for `{"ready":true}`, then open `/signup/client`. A new database starts empty. Leave VITE_API_BASE unset. Configure the optional admin account in Render's environment settings.
4. Free services sleep when idle. The next visit can take about a minute. Pending signals are checked again on startup. Continuous settlement requires an always-running service.

## Production

Run `npm run setup`, `npm run build` and `npm start` from the repository root. Set `NODE_ENV=production`, supply `MONGO_URI`, and serve over HTTPS with the original Host header preserved. The default port is 5000. Keep secrets on the server. The included Compose file is for local development.

For separate hosting, route SPA deep links to index.html and proxy /api to Express, or set `VITE_API_BASE` to the HTTPS API origin at client build time and `CLIENT_ORIGIN` to a comma-separated list of allowed frontend origins on the server. Cookies use HttpOnly and SameSite=Lax with Secure in production. Only if the sites differ, set `CROSS_SITE_COOKIES=true` for SameSite=None with Secure. Browsers can still block third-party cookies, so prefer a single origin. Sessions expire after eight hours. Rate limits and market caches are per process. Configure shared limits before scaling horizontally.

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
| GET | /api/stocks/:id | URL-encoded provider key, daily OHLCV and entry window |
| POST | /api/signals | asset and direction, optional reference in YYYY-MM-DD@price format for stale selection detection |
| GET | /api/signals | Latest 50 records, optional before cursor using the last ID |
| POST | /api/signals/:id/cancel | Cancel a pending, unexpired record |
| GET | /api/analytics | Optional days 0, 30, 90 or 365 and asset key. Returns totals, monthly and top 100 asset groups |

Run `npm run lint`, `npm run build` and `npm test` from the root. Set TEST_MONGO_URI to a disposable local MongoDB instance to include HTTP integration tests. Each creates and drops a randomly named test database. The automated tests use fixtures exclusively in tests. No new runtime dependencies are required.
