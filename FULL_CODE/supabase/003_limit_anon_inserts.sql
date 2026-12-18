-- Apply after schema.sql and live_checks_delta.sql. This file is a proposed delta;
-- do not execute it until the project owner is ready to update the Supabase schema.

-- The honeypot is submitted by the pre-arrival RPC and direct contact inserts.
alter table public.pre_arrival add column if not exists website text;
alter table public.contact_messages add column if not exists website text;

-- Hash the client token (or trusted gateway IP fallback) and retain only recent
-- timestamps. Raw IP/header values are never persisted. The advisory lock makes
-- concurrent inserts for the same hash observe the same five-in-ten-minutes cap.
create table if not exists public.anon_insert_attempts (
  client_hash bytea not null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists anon_insert_attempts_client_time_idx
  on public.anon_insert_attempts (client_hash, created_at desc);
alter table public.anon_insert_attempts enable row level security;
revoke all on table public.anon_insert_attempts from public, anon, authenticated;

create or replace function public.public_text_has_no_contact_data(p_value text)
returns boolean
language sql immutable parallel safe
set search_path = public, pg_catalog
as $$
  select coalesce(p_value, '') !~ '[0-9]{10,}'
     and coalesce(p_value, '') !~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}';
$$;
revoke all on function public.public_text_has_no_contact_data(text) from public;
grant execute on function public.public_text_has_no_contact_data(text) to anon, authenticated;

create or replace function public.limit_public_insert_rate()
returns trigger
language plpgsql security definer
set search_path = public, extensions, pg_catalog
as $$
declare
  request_headers jsonb;
  client_token text;
  v_client_hash bytea;
  recent_count integer;
begin
  -- Staff inserts do not pass through the public-form throttle.
  if coalesce(auth.role(), 'anon') <> 'anon' then
    return new;
  end if;

  request_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  client_token := coalesce(
    -- Prefer gateway-controlled address headers; a caller can rotate its own
    -- x-client-token, so that value is only a last-resort fallback.
    nullif(request_headers ->> 'cf-connecting-ip', ''),
    nullif(split_part(coalesce(request_headers ->> 'x-forwarded-for', ''), ',', 1), ''),
    nullif(request_headers ->> 'x-real-ip', ''),
    nullif(request_headers ->> 'x-client-token', ''),
    'unknown-client'
  );
  v_client_hash := digest(client_token, 'sha256');

  perform pg_advisory_xact_lock(hashtextextended(encode(v_client_hash, 'hex'), 0));
  delete from public.anon_insert_attempts
    where created_at < clock_timestamp() - interval '10 minutes';
  select count(*) into recent_count
    from public.anon_insert_attempts
    where client_hash = v_client_hash
      and created_at >= clock_timestamp() - interval '10 minutes';

  if recent_count >= 5 then
    raise exception 'Too many submissions. Please try again later.' using errcode = 'P0001';
  end if;

  insert into public.anon_insert_attempts(client_hash) values (v_client_hash);
  return new;
end;
$$;
revoke all on function public.limit_public_insert_rate() from public, anon, authenticated;

create trigger throttle_public_pre_arrival
before insert on public.pre_arrival
for each row execute function public.limit_public_insert_rate();
create trigger throttle_public_contact
before insert on public.contact_messages
for each row execute function public.limit_public_insert_rate();

-- Direct table writes are constrained too; the UI normally uses create_pre_arrival.
-- These restrictive policies AND with the existing permissive insert policies.
create policy anon_prearrival_validation_guard on public.pre_arrival
as restrictive for insert to anon, authenticated
with check (
  char_length(trim(coalesce(name, ''))) between 1 and 80
  and age between 0 and 120
  and sex in ('M', 'F', 'Other')
  and travel_mode in ('Ambulance', 'Private vehicle', 'Taxi or rideshare', 'Walking', 'Other')
  and coalesce(emergency_types, '{}'::text[]) <@ array[
    'Chest pain', 'Breathing difficulty', 'Injury', 'Pregnancy-related', 'Fever', 'Other'
  ]::text[]
  and cardinality(coalesce(emergency_types, '{}'::text[])) <= 6
  and (description is null or char_length(trim(description)) between 3 and 500)
  and (transfer_note is null or char_length(trim(transfer_note)) between 3 and 500)
  and (manual_address is null or char_length(trim(manual_address)) between 3 and 500)
  and coalesce(website, '') = ''
  and public.public_text_has_no_contact_data(name)
  and public.public_text_has_no_contact_data(travel_mode)
  and public.public_text_has_no_contact_data(description)
  and public.public_text_has_no_contact_data(transfer_note)
  and public.public_text_has_no_contact_data(manual_address)
  and (self_sbp is null or self_sbp between 0 and 300)
  and (self_dbp is null or self_dbp between 0 and 200)
  and (self_hr is null or self_hr between 0 and 300)
  and (lat is null or lat between -90 and 90)
  and (lng is null or lng between -180 and 180)
  and (provisional_level is null or provisional_level in ('1', '2', '3', '4', '5'))
  and coalesce(stage, 'received') = 'received'
  and coalesce(arrived, false) = false
);

create policy anon_contact_validation_guard on public.contact_messages
as restrictive for insert to anon, authenticated
with check (
  char_length(trim(coalesce(name, ''))) between 1 and 80
  and topic in ('General enquiry', 'Grievance', 'Feedback', 'Technical issue')
  and char_length(trim(coalesce(message, ''))) between 3 and 1000
  and coalesce(website, '') = ''
  and public.public_text_has_no_contact_data(name)
  and public.public_text_has_no_contact_data(topic)
  and public.public_text_has_no_contact_data(message)
);

-- Replace the public RPC with a honeypot-aware overload. The previous signature
-- is revoked (not dropped), preventing a caller from bypassing the honeypot.
revoke all on function public.create_pre_arrival(
  text, int, text, text, text[], text, int, int, int, text, double precision, double precision, text
) from public, anon, authenticated;

create or replace function public.create_pre_arrival(
  p_name text, p_age int, p_sex text, p_travel_mode text, p_emergency_types text[],
  p_description text, p_self_sbp int, p_self_dbp int, p_self_hr int,
  p_transfer_note text, p_lat double precision, p_lng double precision, p_manual_address text,
  p_honeypot text
) returns table(case_code text)
language plpgsql security definer set search_path = public, extensions, pg_catalog as $$
begin
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 80
    or p_age is null or p_age not between 0 and 120
    or p_sex is null or p_sex not in ('M', 'F', 'Other')
    or p_travel_mode is null
    or p_travel_mode not in ('Ambulance', 'Private vehicle', 'Taxi or rideshare', 'Walking', 'Other')
    or coalesce(p_emergency_types, '{}'::text[]) <@ array[
      'Chest pain', 'Breathing difficulty', 'Injury', 'Pregnancy-related', 'Fever', 'Other'
    ]::text[]
    or cardinality(coalesce(p_emergency_types, '{}'::text[])) > 6
    or (nullif(trim(p_description), '') is not null and char_length(trim(p_description)) not between 3 and 500)
    or (nullif(trim(p_transfer_note), '') is not null and char_length(trim(p_transfer_note)) not between 3 and 500)
    or (nullif(trim(p_manual_address), '') is not null and char_length(trim(p_manual_address)) not between 3 and 500)
    or coalesce(p_honeypot, '') <> ''
    or not public.public_text_has_no_contact_data(p_name)
    or not public.public_text_has_no_contact_data(p_travel_mode)
    or not public.public_text_has_no_contact_data(p_description)
    or not public.public_text_has_no_contact_data(p_transfer_note)
    or not public.public_text_has_no_contact_data(p_manual_address)
    or (p_self_sbp is not null and p_self_sbp not between 0 and 300)
    or (p_self_dbp is not null and p_self_dbp not between 0 and 200)
    or (p_self_hr is not null and p_self_hr not between 0 and 300)
    or (p_lat is not null and p_lat not between -90 and 90)
    or (p_lng is not null and p_lng not between -180 and 180) then
    raise exception 'Invalid pre-arrival details';
  end if;

  return query insert into public.pre_arrival as c
    (name, age, sex, travel_mode, emergency_types, description, self_sbp, self_dbp, self_hr,
     transfer_note, lat, lng, manual_address, website)
    values (trim(p_name), p_age, p_sex, p_travel_mode, coalesce(p_emergency_types, '{}'::text[]),
      nullif(trim(p_description), ''), p_self_sbp, p_self_dbp, p_self_hr,
      nullif(trim(p_transfer_note), ''), p_lat, p_lng, nullif(trim(p_manual_address), ''),
      coalesce(p_honeypot, ''))
    returning c.case_code;
end;
$$;
revoke all on function public.create_pre_arrival(
  text, int, text, text, text[], text, int, int, int, text, double precision, double precision, text, text
) from public;
grant execute on function public.create_pre_arrival(
  text, int, text, text, text[], text, int, int, int, text, double precision, double precision, text, text
) to anon, authenticated;
