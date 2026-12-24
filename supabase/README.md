# Supabase setup

1. Create a Supabase project and run `schema.sql` in the SQL Editor. Re-run the latest version on an existing setup to install the profile trigger and approval RPC, create missing profiles, backfill missing contact phone/email values from Auth user metadata, and add the unit/contact/PDF arrears and fiscal-year detail columns. The script removes the old unique-mobile constraint because a contact number need not be unique. It also removes any villa membership from administrator accounts and blocks future administrator-villa links; admins can still manage and view every unit. If the app says `public.profiles` is missing from the schema cache, this step has not completed successfully.
2. Set the project URL and **publishable/anon key** in `supabase-config.js`. This browser key is public; never put the `service_role` key in the website.
3. Enable **Email** sign-in in Supabase Authentication and turn **Confirm email** off under **Authentication → Providers → Email** if users should sign in without email verification. This does not approve their society account: new profiles remain `approved = false`, have no villa membership, and stay on the approval-pending screen until an admin approves them. Set the published app URL as the **Site URL** and add that exact URL to **Redirect URLs** for password recovery. Email/password remains the login method; resident mobile numbers are contact/tracking data only and do not trigger SMS.
4. Create the administrator account using **Create account** with the administrator's email and chosen password. With Confirm email disabled, sign in directly; no confirmation email is needed. In Supabase **Authentication → Users**, update the account email there if necessary, set a private password, and copy the account's UUID. In the SQL Editor, run `update public.profiles set is_admin = true, approved = true where id = 'PASTE-AUTH-USER-UUID-HERE';`. Alternatively, promote by the Auth email with:

   ```sql
   update public.profiles p
   set is_admin = true, approved = true, contact_email = lower(u.email)
   from auth.users u
   where p.id = u.id
     and lower(u.email) = lower('admin@shubhsaverakota.com');
   ```

   The email must already exist in Supabase Auth; changing Auth email/password is done in Supabase Authentication, not by storing a password in app code or SQL. Use a unique strong password, not a shared numeric password. The administrator then signs in with that email and password; there is no separate username or built-in default admin password. The schema prevents administrator accounts from being linked to villas.
5. Sign in as administrator, add villas, then approve resident sign-ups and assign each one to a villa and role. A villa can have one owner account and one renter account.
6. To create resident or additional administrator accounts from the admin screen, deploy `supabase/functions/invite-resident` with `supabase functions deploy invite-resident`. Only an approved administrator can use this form. Admin accounts are approved immediately and cannot be linked to a villa; public sign-up still offers only resident roles. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not copy the service-role key into the website. Share initial passwords privately; users can change them after signing in.
7. Publish the static app over HTTPS. The database policies enforce access even if a resident bypasses the interface.

The app handles Supabase PKCE confirmation links and token-hash links. To make confirmation work even when a resident opens their email on a different device/browser, update the **Confirm signup** template to link directly back to the app with its token hash:

```html
<h2>Confirm your account</h2>
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=email">Confirm email</a></p>
```

For cross-device password recovery, use the same pattern in the **Reset Password** template with `type=recovery`:

```html
<h2>Reset your password</h2>
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery">Reset password</a></p>
```

Supabase's built-in email sender has low test-tier rate and delivery limits; configure a custom SMTP provider for regular delivery. Email and hosting providers may have free tiers, but quotas and terms can change, so zero-cost, reliable production operation cannot be guaranteed. Mobile numbers use international E.164 format, such as `+919876543210`, and are not verified by the app.

Residents can see only their villa's maintenance/payment records and Club House bookings, request an unoccupied future date for ₹1,500, and cannot confirm payments, approve accounts, or manage villas. An administrator approves resident accounts and booking requests, and records/cancels bookings and maintenance payments.

For existing accounts, set an email and password on each existing Auth user while preserving its UUID; migrate its mobile number into `user_metadata.phone` and retain the existing profiles and memberships. Do not delete and recreate Auth users if their admin status or villa memberships must be preserved. Confirm the migration in a backup/staging project first.

The app's prior browser-only records are not automatically uploaded to Supabase.

The private file `supabase/private-maintenance-import.sql` is generated from the society's Maintenance Charges Till 2026 PDF. Keep it out of Git/public hosting because it contains residents' names and mobile numbers. After running `schema.sql`, run that private import script in the Supabase SQL Editor to upsert the 82 unit records, monthly charges, contact details, and PDF arrears snapshot. The arrears are kept separate from monthly payment receipts; compare them with current books before recording settlements.

Administrators can use **View / update maintenance register** to search and edit each unit's `A-001`-style number, owner, contact, type, monthly charge, arrears months, arrears amount, source, and fiscal-year due-month counts. Register totals include units, monthly charges, PDF arrears, total due months, and each fiscal-year subtotal. **Import updated PDF** reads a compatible statement in the browser, previews every parsed row, flags invalid or duplicate values, and requires confirmation before updating the database. The selected PDF is not uploaded; the PDF.js reader is loaded from a pinned Cloudflare CDN version, and only the confirmed extracted records are saved to Supabase. Only units included in that PDF are upserted; omitted units and payment history are left unchanged. Deleting a unit is available in the register and also removes its linked resident accounts, payments, and bookings, so the app asks for confirmation.

The month picker filters recorded payments by the selected billing month. Unpaid past months remain pending (no late fee is calculated); the imported statement's month-level arrears remain a separate balance. If a month has no payment record, the app cannot infer a historical receipt from the PDF.
