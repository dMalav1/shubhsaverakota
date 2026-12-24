# Supabase setup

1. Create a Supabase project and run `schema.sql` in the SQL Editor. Re-run the latest version on an existing setup to install the profile trigger, backfill profile/contact data, add the unit/PDF detail columns, and make all society tables admin-only through row-level security. It also removes resident approval and resident data-access paths. Administrator accounts cannot have villa memberships. If the app says `public.profiles` is missing from the schema cache, this step has not completed successfully.
2. Set the project URL and **publishable/anon key** in `supabase-config.js`. This browser key is public; never put the `service_role` key in the website.
3. In Supabase **Authentication → Sign In / Providers → Email**, disable **Allow new users to sign up**. Keep email/password sign-in enabled. This app has no public signup or account-creation form. Set the published app URL as the **Site URL** and add that exact URL to **Redirect URLs** for password recovery.
4. Create or retain the one administrator from Supabase **Authentication → Users** (not from the website), set a private password, and copy the account UUID. In the SQL Editor, promote that profile by UUID using `update public.profiles set is_admin = true, approved = true where id = 'PASTE-AUTH-USER-UUID-HERE';`. Alternatively, promote by Auth email with:

   ```sql
   update public.profiles p
   set is_admin = true, approved = true, contact_email = lower(u.email)
   from auth.users u
   where p.id = u.id
     and lower(u.email) = lower('admin@shubhsaverakota.com');
   ```

   The email must already exist in Supabase Auth. Update Auth email/password in Supabase Authentication; never store passwords in app code or SQL. Use a unique strong password. The website accepts only this approved admin account.
5. To disable the previously deployed account-invitation endpoint, deploy its retired handler with `supabase functions deploy invite-resident`. It now rejects account-creation requests. Existing non-admin Auth users are not deleted, but they cannot sign in to the app or access society tables. Delete old Auth users separately in Supabase only if you explicitly want them removed.
6. Publish the static app over HTTPS. Database row-level security grants society data access only to approved administrators.

The app handles Supabase PKCE and token-hash recovery links. To support cross-device password recovery, update the **Reset Password** email template to link directly back to the app with its token hash:

```html
<h2>Reset your password</h2>
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=recovery">Reset password</a></p>
```

Supabase's built-in email sender has low test-tier rate and delivery limits; configure a custom SMTP provider for regular delivery. Email and hosting providers may have free tiers, but quotas and terms can change, so zero-cost, reliable production operation cannot be guaranteed.

The app's prior browser-only records are not automatically uploaded to Supabase.

The private file `supabase/private-maintenance-import.sql` is generated from the society's Maintenance Charges Till 2026 PDF. Keep it out of Git/public hosting because it contains residents' names and mobile numbers. After running `schema.sql`, run that private import script in the Supabase SQL Editor to upsert the 82 unit records, monthly charges, contact details, and PDF arrears snapshot. Then use **Import updated PDF** in the register to populate the fiscal-year columns. The arrears are kept separate from monthly payment receipts; compare them with current books before recording settlements.

The administrator can use **View / update maintenance register** to search and edit each unit's `A-001`-style number, owner, contact, type, monthly charge, arrears months, arrears amount, source, and fiscal-year due-month counts. Register totals include units, monthly charges, PDF arrears, total due months, and each fiscal-year subtotal. **Import updated PDF** reads a compatible statement in the browser, previews every parsed row, flags invalid or duplicate values, and requires confirmation before updating the database. The selected PDF is not uploaded; only confirmed extracted records are saved to Supabase. Only units included in that PDF are upserted; omitted units and payment history are left unchanged.

The month picker filters recorded payments by the selected billing month. A prior month displays **Paid** when a payment receipt for that month exists in `payments`; unpaid months remain pending (no late fee is calculated). The supplied PDF is an arrears snapshot, not a receipt ledger, so it cannot establish which individual months were paid. Re-importing it updates unit arrears but never creates or removes payment history.
