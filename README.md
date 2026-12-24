# Shubh Savera Society

Admin-only maintenance dashboard built with React, Spring Boot, and PostgreSQL. The React app includes the villa register, month-by-month payment ledger, Club House bookings, and in-browser PDF statement import. PDF imports update villa details and arrears only; they do not create historical payment receipts. The former Supabase records are not automatically migrated.

The interface supports mobile layouts, English/Hindi, and white/light or dark themes. Theme and language choices are saved in the browser. App notifications use the same in-page style, without a countdown/progress bar or browser-native confirmation popups. The public site URL can be shared, but record access remains limited to the configured administrator account.

Recording a maintenance payment or Club House booking requires JPG, PNG, or PDF payment proof (up to 5 MB; uploaded PDFs may contain up to 10 pages). Proof is stored in PostgreSQL. Each action generates a black-and-white PDF receipt that can be downloaded from the app; filenames identify the villa and either the maintenance month/year or Club House booking date. Receipts include the villa/owner, charge details, payment proof, and a green “PAID BY VILLA [number]” society seal. The receipt notes that proof is not independently bank-verified. Older records without proof cannot generate a receipt. New Club House bookings cost ₹1,600 and can be cancelled; cancelled bookings remain in the database but are hidden from the Club House list. “Developed by Dhiren Malav” appears as a website watermark, not in receipt PDFs.

## Where records are stored

The frontend does not store society records. Villa details, payment receipts, arrears, fiscal-year entries, and Club House bookings are stored by the Java API in PostgreSQL. Locally, the configured database is `shubh_savera` on your PostgreSQL server. On a hosted deployment, the API's `DATABASE_URL`, `DATABASE_USERNAME`, and `DATABASE_PASSWORD` choose the hosted PostgreSQL database. The login credential stays in React memory for the session; the configured administrator password is held by the backend environment and BCrypt-encoded at startup.

The local database and the hosted database are separate. A PDF import updates villa/register data but is not a payment-receipt history. Back up or deliberately migrate any local records you need; do not assume deployment copies them.

## Run locally

Requirements: Node.js 22 (see `frontend/.nvmrc`), Java 17+, Maven 3.9+, and PostgreSQL 14+.

1. Create a PostgreSQL database named `shubh_savera`.
2. In PowerShell, configure the backend environment and start Spring Boot:

   ```powershell
   $env:APP_ADMIN_USERNAME = "admin@shubhsaverakota.com"
   $env:APP_ADMIN_PASSWORD = "<long-unique-secret>"
   $env:DATABASE_URL = "jdbc:postgresql://localhost:5432/shubh_savera"
   $env:DATABASE_USERNAME = "postgres"
   $env:DATABASE_PASSWORD = "<database-password>"
   $env:APP_CORS_ORIGIN = "http://localhost:5173"
   Set-Location backend
   mvn spring-boot:run
   ```

3. In a second terminal, install dependencies and start the React app:

   ```powershell
   Set-Location frontend
   npm ci
   npm run dev
   ```

   Open `http://localhost:5173`. The Vite development server proxies `/api` requests to `http://localhost:8080`.

   Run the PDF parser regression tests with `npm run test` from `frontend`.

## Free-tier deployment

A reasonable $0/month hobby setup is **Cloudflare Pages** for the public React site, **Render Free Web Service** for the Java API, and **Neon Free** for persistent PostgreSQL. These free plans have quotas and can change. Render sleeps an idle free API and its first request can take about a minute; Neon suspends idle compute. This is free-tier hosting, not an always-on or uptime guarantee. Avoid Render's free Postgres for permanent records: Render documents that free databases expire after 30 days. Review the current [Render free plan limits](https://render.com/docs/free), [Neon pricing/limits](https://neon.com/pricing), and [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) before launch.

1. Push this repository to GitHub. In Cloudflare, create a Pages project from the repository with root directory `frontend`, build command `npm run build`, output directory `dist`, and Node.js 22. Add the build environment variable `VITE_API_URL` with the Render API's HTTPS base URL (for example `https://your-api.onrender.com`, no trailing slash) before the first production build.
2. In Neon, create a PostgreSQL project/database and copy its connection settings from **Connect**. In Render, create a Blueprint from this repository; it will read `render.yaml` and configure the free Docker web service and `/api/health` check.
3. Set the Blueprint's unsynced Render environment values: `APP_ADMIN_PASSWORD` to a new strong secret, `DATABASE_URL` to Neon’s JDBC URL (include `?sslmode=require`), `DATABASE_USERNAME` and `DATABASE_PASSWORD` from Neon, and `APP_CORS_ORIGIN` to the exact Cloudflare Pages site origin (for example `https://your-project.pages.dev`, no trailing slash). `APP_ADMIN_USERNAME` defaults to `admin@shubhsaverakota.com` and can be changed in the Render dashboard. Never commit these secrets.
4. Wait for the Render service to deploy and confirm `https://your-api.onrender.com/api/health` returns `{"status":"UP"}`. Trigger a new Cloudflare Pages deployment after setting `VITE_API_URL`; the built browser app needs this public API base URL.
5. Open the Cloudflare Pages URL and sign in with the configured admin email and password. Anyone can open the site, but this application has **one administrator account** and no resident accounts; do not share administrator credentials. Import the statement to populate the hosted villa register. It does not create historical payment receipts.

Create a database backup/export before moving existing local data. Keep API and database secrets in the hosting providers' environment-variable settings, use HTTPS, and periodically test a database backup/restore. Free quotas, account policies, and plan details can change; “free” does not guarantee permanent availability.

The frontend CI workflow tests and builds the React app on pushes; Cloudflare Pages performs its own deployment from the connected Git repository. The backend requires an administrator username and password from environment variables and provides no account-creation flow. See [backend/README.md](backend/README.md) for API details.
