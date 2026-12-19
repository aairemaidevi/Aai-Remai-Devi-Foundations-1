create table if not exists public.volunteer_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  mobile text not null check (char_length(mobile) between 7 and 30),
  address text not null check (char_length(address) between 1 and 1000),
  cause text not null check (cause in ('education', 'livelihoods', 'health', 'women')),
  created_at timestamptz not null default now()
);

create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_name text not null check (char_length(donor_name) between 1 and 120),
  donor_email text not null check (char_length(donor_email) between 3 and 254),
  cause text not null check (cause in ('education', 'livelihoods', 'health', 'women')),
  frequency text not null check (frequency in ('once', 'monthly')),
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  volunteer_updates boolean not null default false,
  payment_provider text,
  payment_reference text unique,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.volunteer_submissions
  add column if not exists interests text,
  add column if not exists photo_path text,
  add column if not exists registration_fee_paise bigint not null default 0,
  add column if not exists payment_reference text,
  add column if not exists payment_status text not null default 'pending',
  add column if not exists confirmation_email_sent_at timestamptz;

alter table public.volunteer_submissions
  alter column payment_status set default 'pending';

alter table public.volunteer_submissions
  drop constraint if exists volunteer_submissions_registration_fee_paise_check;

alter table public.volunteer_submissions
  add constraint volunteer_submissions_registration_fee_paise_check
  check (registration_fee_paise >= 0);

alter table public.volunteer_submissions
  drop constraint if exists volunteer_submissions_payment_status_check;

alter table public.volunteer_submissions
  add constraint volunteer_submissions_payment_status_check
  check (payment_status in ('pending', 'paid', 'failed', 'refunded'));

alter table public.volunteer_submissions
  drop constraint if exists volunteer_submissions_interests_length_check;

alter table public.volunteer_submissions
  add constraint volunteer_submissions_interests_length_check
  check (interests is null or char_length(interests) <= 1000);

create unique index if not exists volunteer_submissions_payment_reference_key
  on public.volunteer_submissions (payment_reference)
  where payment_reference is not null;

alter table public.donations
  add column if not exists donor_name text,
  add column if not exists donor_email text,
  add column if not exists donor_mobile text,
  add column if not exists cause text,
  add column if not exists frequency text,
  add column if not exists amount_paise bigint,
  add column if not exists currency text default 'INR',
  add column if not exists volunteer_updates boolean not null default false,
  add column if not exists payment_provider text,
  add column if not exists payment_reference text,
  add column if not exists status text not null default 'pending',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists paid_at timestamptz,
  add column if not exists confirmation_email_sent_at timestamptz;

create unique index if not exists donations_payment_reference_key
  on public.donations (payment_reference);

alter table public.donations
  drop constraint if exists donations_donor_mobile_length_check;

alter table public.donations
  add constraint donations_donor_mobile_length_check
  check (donor_mobile is null or char_length(donor_mobile) between 7 and 30);

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'donations'
      and column_name = 'amount_rupees'
  ) then
    execute '
      update public.donations
      set amount_paise = round(amount_rupees * 100)::bigint
      where amount_paise is null
    ';
    execute 'alter table public.donations alter column amount_rupees drop not null';
  end if;
end $$;

alter table public.donations
  alter column amount_paise type bigint using amount_paise::bigint;

alter table public.donations
  alter column amount_paise set not null;

alter table public.donations
  drop constraint if exists donations_amount_paise_positive;

alter table public.donations
  add constraint donations_amount_paise_positive check (amount_paise > 0);

create table if not exists public.payment_qr_config (
  kind text primary key check (kind in ('donation', 'volunteer')),
  storage_bucket text not null check (char_length(storage_bucket) between 1 and 100),
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.payment_qr_config enable row level security;
revoke all on table public.payment_qr_config from anon, authenticated;
grant select on table public.payment_qr_config to anon, authenticated;

drop policy if exists "Public can view active payment QR configuration" on public.payment_qr_config;
create policy "Public can view active payment QR configuration"
  on public.payment_qr_config
  for select
  to anon, authenticated
  using (active);

alter table public.volunteer_submissions enable row level security;
alter table public.donations enable row level security;

revoke all on table public.volunteer_submissions from anon, authenticated;
revoke all on table public.donations from anon, authenticated;
grant insert on table public.volunteer_submissions to anon, authenticated;
grant insert on table public.donations to anon, authenticated;

drop policy if exists "Public can submit volunteer forms" on public.volunteer_submissions;
create policy "Public can submit volunteer forms"
  on public.volunteer_submissions
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Public can submit pending donations" on public.donations;
create policy "Public can submit pending donations"
  on public.donations
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and payment_provider is null
    and paid_at is null
  );

drop policy if exists "Public can submit volunteer forms" on public.volunteer_submissions;
drop policy if exists "Public can submit pending volunteer registrations" on public.volunteer_submissions;
create policy "Public can submit pending volunteer registrations"
  on public.volunteer_submissions
  for insert
  to anon, authenticated
  with check (
    payment_status = 'pending'
    and registration_fee_paise = 10100
    and payment_reference is not null
    and char_length(payment_reference) between 6 and 64
  );

insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do update set public = excluded.public;

insert into storage.buckets (id, name, public)
values ('volunteer-photos', 'volunteer-photos', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public)
values ('payment-qr', 'payment-qr', false)
on conflict (id) do update set public = false;

drop policy if exists "Public can view site images" on storage.objects;
create policy "Public can view site images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'site-images');

drop policy if exists "Public can upload volunteer registration photos" on storage.objects;
create policy "Public can upload volunteer registration photos"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'volunteer-photos'
    and name like 'registrations/%'
  );

drop policy if exists "Public can view configured payment QR images" on storage.objects;
create policy "Public can view configured payment QR images"
  on storage.objects
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.payment_qr_config q
      where q.active
        and q.storage_bucket = bucket_id
        and q.storage_path = name
    )
  );

create or replace function public.get_donation_payment_status(submission_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select d.status
  from public.donations d
  where d.id = submission_id
  limit 1
$$;

create or replace function public.get_volunteer_payment_status(submission_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select v.payment_status
  from public.volunteer_submissions v
  where v.id = submission_id
  limit 1
$$;

revoke all on function public.get_donation_payment_status(uuid) from public;
revoke all on function public.get_volunteer_payment_status(uuid) from public;
grant execute on function public.get_donation_payment_status(uuid) to anon, authenticated;
grant execute on function public.get_volunteer_payment_status(uuid) to anon, authenticated;

create extension if not exists pg_net;

create or replace function public.notify_paid_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_record jsonb := to_jsonb(old);
  new_record jsonb := to_jsonb(new);
  status_column text;
  endpoint text;
  webhook_secret text;
begin
  status_column := case
    when tg_table_name = 'volunteer_submissions' then 'payment_status'
    else 'status'
  end;

  if old_record ->> status_column is not distinct from new_record ->> status_column
    or new_record ->> status_column <> 'paid' then
    return new;
  end if;

  select decrypted_secret into endpoint
  from vault.decrypted_secrets
  where name = 'payment_confirmation_webhook_url'
  order by created_at desc
  limit 1;

  select decrypted_secret into webhook_secret
  from vault.decrypted_secrets
  where name = 'payment_confirmation_webhook_secret'
  order by created_at desc
  limit 1;

  if endpoint is null or webhook_secret is null then
    raise exception 'Payment confirmation webhook secrets are missing from Supabase Vault.';
  end if;

  perform net.http_post(
    url := endpoint,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || webhook_secret
    ),
    body := jsonb_build_object(
      'table', tg_table_name,
      'record', new_record,
      'old_record', old_record
    )
  );

  return new;
end;
$$;

drop trigger if exists donations_notify_paid_submission on public.donations;
create trigger donations_notify_paid_submission
  after update of status on public.donations
  for each row
  when (old.status is distinct from new.status and new.status = 'paid')
  execute function public.notify_paid_submission();

drop trigger if exists volunteer_notify_paid_submission on public.volunteer_submissions;
create trigger volunteer_notify_paid_submission
  after update of payment_status on public.volunteer_submissions
  for each row
  when (old.payment_status is distinct from new.payment_status and new.payment_status = 'paid')
  execute function public.notify_paid_submission();

notify pgrst, 'reload schema';
