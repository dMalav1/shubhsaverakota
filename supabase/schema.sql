create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  contact_email text,
  requested_role text not null default 'owner' check (requested_role in ('owner', 'renter')),
  requested_villa_number text not null default '',
  is_admin boolean not null default false,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists contact_email text;
drop index if exists public.profiles_phone_unique;
create index if not exists profiles_phone_idx
  on public.profiles (phone) where phone is not null;

create table if not exists public.villas (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  monthly_charge integer not null check (monthly_charge between 1 and 1000000),
  owner_name text not null default '',
  owner_phone text,
  unit_type text check (unit_type is null or unit_type in ('V', 'P')),
  pdf_arrears_months integer not null default 0 check (pdf_arrears_months >= 0),
  pdf_arrears_amount integer not null default 0 check (pdf_arrears_amount >= 0),
  pdf_fiscal_year_dues jsonb not null default '{}'::jsonb,
  pdf_fiscal_year_months jsonb not null default '{}'::jsonb,
  pdf_arrears_source text not null default '',
  created_at timestamptz not null default now()
);

alter table public.villas add column if not exists owner_name text not null default '';
alter table public.villas add column if not exists owner_phone text;
alter table public.villas add column if not exists unit_type text;
alter table public.villas add column if not exists pdf_arrears_months integer not null default 0;
alter table public.villas add column if not exists pdf_arrears_amount integer not null default 0;
alter table public.villas add column if not exists pdf_fiscal_year_dues jsonb not null default '{}'::jsonb;
alter table public.villas add column if not exists pdf_fiscal_year_months jsonb not null default '{}'::jsonb;
alter table public.villas add column if not exists pdf_arrears_source text not null default '';
alter table public.villas drop constraint if exists villas_unit_type_check;
alter table public.villas add constraint villas_unit_type_check
  check (unit_type is null or unit_type in ('V', 'P'));
alter table public.villas drop constraint if exists villas_pdf_arrears_months_check;
alter table public.villas add constraint villas_pdf_arrears_months_check
  check (pdf_arrears_months >= 0);
alter table public.villas drop constraint if exists villas_pdf_arrears_amount_check;
alter table public.villas add constraint villas_pdf_arrears_amount_check
  check (pdf_arrears_amount >= 0);
alter table public.villas drop constraint if exists villas_pdf_fiscal_year_dues_check;
alter table public.villas add constraint villas_pdf_fiscal_year_dues_check
  check (jsonb_typeof(pdf_fiscal_year_dues) = 'object');
alter table public.villas drop constraint if exists villas_pdf_fiscal_year_months_check;
alter table public.villas add constraint villas_pdf_fiscal_year_months_check
  check (jsonb_typeof(pdf_fiscal_year_months) = 'object');

create table if not exists public.villa_memberships (
  villa_id uuid not null references public.villas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'renter')),
  primary key (villa_id, role),
  unique (user_id)
);

create or replace function public.prevent_admin_villa_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.profiles
    where id = new.user_id and is_admin
  ) then
    raise exception 'Administrator accounts cannot be linked to a villa.';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_admin_villa_membership on public.villa_memberships;
create trigger prevent_admin_villa_membership
  before insert or update of user_id on public.villa_memberships
  for each row execute procedure public.prevent_admin_villa_membership();

create or replace function public.remove_admin_villa_memberships()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_admin then
    delete from public.villa_memberships where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists remove_admin_villa_memberships on public.profiles;
create trigger remove_admin_villa_memberships
  after update of is_admin on public.profiles
  for each row execute procedure public.remove_admin_villa_memberships();

delete from public.villa_memberships as memberships
using public.profiles as profiles
where memberships.user_id = profiles.id and profiles.is_admin;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas(id) on delete cascade,
  billing_month text not null check (billing_month ~ '^\d{4}-\d{2}$'),
  amount integer not null check (amount > 0),
  paid_at timestamptz not null default now(),
  unique (villa_id, billing_month)
);

create table if not exists public.club_bookings (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas(id) on delete cascade,
  requested_by uuid not null references public.profiles(id),
  booking_date date not null,
  charge integer not null default 1500 check (charge = 1500),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

create unique index if not exists one_active_club_booking_per_day
  on public.club_bookings (booking_date) where status in ('requested', 'confirmed');

create or replace function public.is_society_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and is_admin
  );
$$;

create or replace function public.is_villa_member(target_villa uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.villa_memberships
    where villa_id = target_villa and user_id = (select auth.uid())
  );
$$;

create or replace function public.approve_society_resident(target_user uuid, target_villa uuid, assigned_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_society_admin()) then
    raise exception 'Only an administrator can approve resident accounts.';
  end if;
  if assigned_role not in ('owner', 'renter') then
    raise exception 'Role must be owner or renter.';
  end if;

  update public.profiles
    set approved = true
    where id = target_user and not is_admin and not approved;
  if not found then
    raise exception 'This account is already approved or does not exist.';
  end if;

  insert into public.villa_memberships (villa_id, user_id, role)
    values (target_villa, target_user, assigned_role);
end;
$$;

create or replace function public.handle_new_society_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role_value text;
begin
  requested_role_value := coalesce(new.raw_user_meta_data ->> 'requested_role', 'owner');
  if requested_role_value not in ('owner', 'renter') then
    requested_role_value := 'owner';
  end if;

  insert into public.profiles (id, full_name, phone, contact_email, requested_role, requested_villa_number)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', new.phone)), '')
    ),
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
      nullif(trim(new.phone), '')
    ),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'contact_email'), ''), new.email),
    requested_role_value,
    coalesce(trim(new.raw_user_meta_data ->> 'villa_number'), '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_society_profile on auth.users;
create trigger on_auth_user_created_society_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_society_user();

insert into public.profiles (id, full_name, phone, contact_email, requested_role, requested_villa_number)
select
  users.id,
  coalesce(
    nullif(trim(users.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(users.email, '@', 1), ''),
    nullif(trim(users.raw_user_meta_data ->> 'phone'), ''),
    'Resident'
  ),
  nullif(trim(users.raw_user_meta_data ->> 'phone'), ''),
  coalesce(nullif(trim(users.raw_user_meta_data ->> 'contact_email'), ''), users.email),
  case
    when users.raw_user_meta_data ->> 'requested_role' in ('owner', 'renter')
      then users.raw_user_meta_data ->> 'requested_role'
    else 'owner'
  end,
  coalesce(trim(users.raw_user_meta_data ->> 'villa_number'), '')
from auth.users as users
where not exists (
  select 1 from public.profiles where profiles.id = users.id
);

update public.profiles as profiles
set
  phone = coalesce(
    nullif(trim(profiles.phone), ''),
    nullif(trim(users.raw_user_meta_data ->> 'phone'), ''),
    nullif(trim(users.phone), '')
  ),
  contact_email = coalesce(
    nullif(trim(profiles.contact_email), ''),
    nullif(trim(users.raw_user_meta_data ->> 'contact_email'), ''),
    users.email
  )
from auth.users as users
where profiles.id = users.id
  and (
    nullif(trim(profiles.phone), '') is null
    or nullif(trim(profiles.contact_email), '') is null
  );

alter table public.profiles enable row level security;
alter table public.villas enable row level security;
alter table public.villa_memberships enable row level security;
alter table public.payments enable row level security;
alter table public.club_bookings enable row level security;

drop policy if exists "profiles visible to self or admin" on public.profiles;
create policy "profiles visible to self or admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_society_admin()));
drop policy if exists "admins manage profiles" on public.profiles;
create policy "admins manage profiles" on public.profiles
  for update to authenticated
  using ((select public.is_society_admin()))
  with check ((select public.is_society_admin()));

drop policy if exists "villas visible to members" on public.villas;
create policy "villas visible to members" on public.villas
  for select to authenticated
  using ((select public.is_society_admin()) or (select public.is_villa_member(id)));
drop policy if exists "admins insert villas" on public.villas;
create policy "admins insert villas" on public.villas
  for insert to authenticated with check ((select public.is_society_admin()));
drop policy if exists "admins update villas" on public.villas;
create policy "admins update villas" on public.villas
  for update to authenticated
  using ((select public.is_society_admin()))
  with check ((select public.is_society_admin()));
drop policy if exists "admins delete villas" on public.villas;
create policy "admins delete villas" on public.villas
  for delete to authenticated using ((select public.is_society_admin()));

drop policy if exists "members view memberships" on public.villa_memberships;
create policy "members view memberships" on public.villa_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_society_admin()));
drop policy if exists "admins manage memberships" on public.villa_memberships;
create policy "admins manage memberships" on public.villa_memberships
  for all to authenticated
  using ((select public.is_society_admin()))
  with check ((select public.is_society_admin()));

drop policy if exists "members view payments" on public.payments;
create policy "members view payments" on public.payments
  for select to authenticated
  using ((select public.is_society_admin()) or (select public.is_villa_member(villa_id)));
drop policy if exists "admins manage payments" on public.payments;
create policy "admins manage payments" on public.payments
  for all to authenticated
  using ((select public.is_society_admin()))
  with check ((select public.is_society_admin()));

drop policy if exists "members view bookings" on public.club_bookings;
create policy "members view bookings" on public.club_bookings
  for select to authenticated
  using ((select public.is_society_admin()) or (select public.is_villa_member(villa_id)));
drop policy if exists "members request bookings" on public.club_bookings;
create policy "members request bookings" on public.club_bookings
  for insert to authenticated
  with check (
    requested_by = (select auth.uid())
    and status = 'requested'
    and charge = 1500
    and booking_date >= current_date
    and exists (
      select 1 from public.villa_memberships
      where villa_id = club_bookings.villa_id and user_id = (select auth.uid())
    )
  );
drop policy if exists "admins manage bookings" on public.club_bookings;
create policy "admins manage bookings" on public.club_bookings
  for all to authenticated
  using ((select public.is_society_admin()))
  with check ((select public.is_society_admin()));

revoke all on public.profiles, public.villas, public.villa_memberships, public.payments, public.club_bookings from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.villas to authenticated;
grant select, insert, update, delete on public.villa_memberships to authenticated;
grant select, insert, update, delete on public.payments to authenticated;
grant select, insert, update, delete on public.club_bookings to authenticated;
revoke all on function public.is_society_admin() from public, anon;
revoke all on function public.is_villa_member(uuid) from public, anon;
grant execute on function public.is_society_admin() to authenticated;
grant execute on function public.is_villa_member(uuid) to authenticated;
revoke all on function public.approve_society_resident(uuid, uuid, text) from public, anon;
grant execute on function public.approve_society_resident(uuid, uuid, text) to authenticated;

-- After creating your first account, promote its UUID from Authentication > Users:
-- update public.profiles set is_admin = true, approved = true where id = 'AUTH-USER-UUID';
