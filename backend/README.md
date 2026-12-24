# Society Admin API

Admin-only Java 17 / Spring Boot REST backend for villas, maintenance payments, and Club House bookings. The API has one configured administrator and no registration, invitations, owner accounts, or renter accounts.

## Requirements and run

- Java 17+
- Maven 3.9+
- PostgreSQL 14+ (or another currently supported PostgreSQL release)

Create a database, for example:

```sql
CREATE DATABASE shubh_savera;
```

From the `backend` directory, configure the administrator and database connection in the process environment, then run:

```powershell
$env:APP_ADMIN_USERNAME = "admin@shubhsaverakota.com"
$env:APP_ADMIN_PASSWORD = "<long-unique-secret>"
$env:DATABASE_URL = "jdbc:postgresql://localhost:5432/shubh_savera"
$env:DATABASE_USERNAME = "postgres"
$env:DATABASE_PASSWORD = "<database-password>"
$env:APP_CORS_ORIGIN = "http://localhost:5173"
mvn spring-boot:run
```

`APP_ADMIN_USERNAME` and `APP_ADMIN_PASSWORD` are required; the application refuses to start if either is missing. The password is BCrypt-encoded for the in-memory Spring Security administrator and is never persisted. Do not commit credentials or put them in frontend code. For a production deployment, supply secrets through its secret manager, use HTTPS/TLS, and restrict network access appropriately. HTTP Basic credentials are reusable secrets and must only be sent over TLS outside local development.

Build and run tests:

```powershell
mvn test
mvn package
java -jar target\society-admin-api-1.0.0.jar
```

The default PostgreSQL connection is `jdbc:postgresql://localhost:5432/shubh_savera`, user `postgres`; set `DATABASE_PASSWORD` (and override the other connection variables as needed). `APP_CORS_ORIGIN` allows exactly one origin and defaults to `http://localhost:5173`.

Hibernate creates/updates the tables on startup (`ddl-auto: update`); a PostgreSQL partial unique index prevents two active Club House reservations for the same date. Review and manage schema evolution deliberately before production deployments. No data migration is included: existing application records are not automatically transferred into this backend.

## Authentication

All `/api/**` routes require HTTP Basic credentials except `GET /api/health`. Keep the credentials only in the React app's in-memory state, send them in the `Authorization: Basic ...` header, and clear them when the admin signs out. `GET /api/auth/me` validates credentials and returns `{"username":"admin@shubhsaverakota.com","role":"ADMIN"}`. There are no account-creation endpoints.

## API contract

All request/response bodies are JSON. IDs are numeric. Invalid input returns HTTP 400; missing records return HTTP 404; duplicate villa numbers, duplicate villa/month payments, and active booking-date conflicts return HTTP 409. Errors have the shape:

```json
{
  "timestamp": "2026-01-01T12:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Request validation failed.",
  "path": "/api/villas",
  "fieldErrors": {"number": "must not be blank"}
}
```

### Villas

- `GET /api/villas` — list villas.
- `POST /api/villas` — create a villa; returns 201.
- `PUT /api/villas/{id}` — replace the villa's editable data.
- `DELETE /api/villas/{id}` — delete only if there are no linked payment or booking records; returns 204 otherwise.
- `POST /api/villas/import` — accepts a JSON array of villa DTOs and upserts only the included villas by `number`. Omitted villas and all payment records remain unchanged. The frontend should call this only after its import preview is confirmed.

Villa response and write fields:

```json
{
  "id": 1,
  "number": "A-01",
  "ownerName": "Example Name",
  "ownerPhone": "9000000000",
  "unitType": "3 BHK",
  "monthlyCharge": 1500.00,
  "arrearsMonths": 0,
  "arrearsAmount": 0.00,
  "arrearsSource": null,
  "fiscalYearDues": {"2025-26": 3},
  "fiscalYearMonths": {"2025-26": "Apr-Jun"}
}
```

`id` is returned by the API; for create, update, and import requests it is ignored. `fiscalYearDues` is a JSON object mapping fiscal-year labels to integer due counts; `fiscalYearMonths` independently maps fiscal-year labels to month-label strings. Both are stored as PostgreSQL `jsonb` and default to `{}`. `unitType` can be `null`, blank, or omitted. `monthlyCharge`, `arrearsMonths`, and `arrearsAmount` default to zero when omitted or null; the fiscal-year maps default to empty objects. Other provided villa fields are saved as submitted. Monetary amounts must be nonnegative.

### Payments

- `GET /api/payments` — payment history.
- `GET /api/payments?month=YYYY-MM` — history for that billing month.
- `POST /api/payments` — record a payment; `paidAt` is set by the server; returns 201.
- `DELETE /api/payments/{id}` — remove a payment; returns 204.

Create a payment with `multipart/form-data` fields `villaId`, `billingMonth`, `amount`, and required `proof` (JPG, PNG, or PDF; 5 MB maximum; PDF up to 10 pages). Payment rows return `{id,villaId,billingMonth,amount,paidAt,proofAttached}`. At most one payment per villa and billing month is allowed. `GET /api/payments/{id}/receipt.pdf` generates a receipt PDF with its associated payment proof.

### Club House bookings

- `GET /api/bookings` — list bookings.
- `POST /api/bookings` — create a booking with `{"villaId":1,"bookingDate":"2026-01-31","status":"CONFIRMED"}`; status may be omitted and defaults to `CONFIRMED`; returns 201.
- `PATCH /api/bookings/{id}` — change status with `{"status":"CANCELLED"}` or `{"status":"CONFIRMED"}`.

Booking rows return `{id,villaId,bookingDate,charge,status}`. Status values returned are `CONFIRMED` and `CANCELLED`; legacy `BOOKED`/`CANCELED` values are accepted and normalized. The charge for new bookings is fixed at 1600.00; it is assigned by the server regardless of request data. Existing bookings keep their original recorded charge. `GET /api/bookings` includes every status so the frontend can filter cancellations. Only one active reservation can exist per date. Canceled reservations remain in history and release the date.

Villa fiscal-year fields use native PostgreSQL `jsonb` columns. Hibernate creates those columns for a new database. If upgrading a database created by an earlier version of this API, inspect and manually migrate its previous scalar fiscal-year columns before starting this version; scalar totals do not contain enough information to reconstruct year-by-year due counts and month labels.

### Health

- `GET /api/health` — public liveness response `{"status":"UP"}`.
