# Shubh Savera Society

Admin-only maintenance dashboard built with React, Spring Boot, and PostgreSQL. The React app includes the villa register, month-by-month payment ledger, Club House bookings, and in-browser PDF statement import. PDF imports update villa details and arrears only; they do not create historical payment receipts. The former Supabase records are not automatically migrated.

## Run locally

Requirements: Node.js 22, Java 17+, Maven 3.9+, and PostgreSQL 14+.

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

The backend requires an administrator username and password from environment variables and provides no account-creation flow. Never put backend credentials in frontend code. For deployment, host the frontend and API separately over HTTPS, set the API's `APP_CORS_ORIGIN` to the frontend origin, and set the GitHub Actions repository variable `VITE_API_URL` to the API's base URL. See [backend/README.md](backend/README.md) for API details and production guidance.
