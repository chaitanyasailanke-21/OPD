-- Consent-based public location updates. Staff retain read access through the
-- existing pre_arrival RLS policy; anonymous clients receive RPC-only writes.
alter table public.pre_arrival
  add column if not exists location_token_hash text,
  add column if not exists location_updated_at timestamptz;

-- Keep the established intake RPC and validation, adding the transport choices
-- required by the arrival form. The older overload remains revoked by 003.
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
    or p_travel_mode not in ('Ambulance', 'Bike', 'Auto', 'Cab', 'Private vehicle', 'Taxi or rideshare', 'Walking', 'Other')
    or coalesce(p_emergency_types, '{}'::text[]) <@ array['Chest pain', 'Breathing difficulty', 'Injury', 'Pregnancy-related', 'Fever', 'Other']::text[]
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
    (name, age, sex, travel_mode, emergency_types, description, self_sbp, self_dbp, self_hr, transfer_note, lat, lng, manual_address, website)
    values (trim(p_name), p_age, p_sex, p_travel_mode, coalesce(p_emergency_types, '{}'::text[]),
      nullif(trim(p_description), ''), p_self_sbp, p_self_dbp, p_self_hr,
      nullif(trim(p_transfer_note), ''), p_lat, p_lng, nullif(trim(p_manual_address), ''), coalesce(p_honeypot, ''))
    returning c.case_code;
end;
$$;
revoke all on function public.create_pre_arrival(text, int, text, text, text[], text, int, int, int, text, double precision, double precision, text, text) from public;
grant execute on function public.create_pre_arrival(text, int, text, text, text[], text, int, int, int, text, double precision, double precision, text, text) to anon, authenticated;

create or replace function public.enable_prearrival_tracking(p_code text, p_token_hash text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare changed integer;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  update public.pre_arrival
     set location_token_hash = p_token_hash,
         location_updated_at = null
   where case_code = p_code
     and arrived = false
     and lat is not null and lng is not null
     and created_at > now() - interval '5 minutes'
     and location_token_hash is null;
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.update_prearrival_location(
  p_code text, p_token text, p_lat double precision, p_lng double precision
) returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare changed integer;
begin
  if p_token is null or char_length(p_token) <> 64
    or p_lat is null or p_lat not between -90 and 90
    or p_lng is null or p_lng not between -180 and 180 then return false; end if;
  update public.pre_arrival
     set lat = p_lat, lng = p_lng, location_updated_at = now()
   where case_code = p_code
     and location_token_hash = encode(digest(p_token, 'sha256'), 'hex')
     and arrived = false
     and created_at > now() - interval '6 hours'
     and (location_updated_at is null or location_updated_at < now() - interval '4 seconds');
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

-- Reaching the hospital ends tracking and removes the last shared coordinates.
create or replace function public.clear_arrival_location_after_arrival()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  if new.arrived and not old.arrived then
    new.lat := null;
    new.lng := null;
    new.location_token_hash := null;
    new.location_updated_at := null;
  end if;
  return new;
end;
$$;

create trigger clear_prearrival_location_on_arrival
before update of arrived on public.pre_arrival
for each row execute function public.clear_arrival_location_after_arrival();

revoke all on function public.enable_prearrival_tracking(text, text) from public, anon, authenticated;
revoke all on function public.update_prearrival_location(text, text, double precision, double precision) from public, anon, authenticated;
grant execute on function public.enable_prearrival_tracking(text, text) to anon, authenticated;
grant execute on function public.update_prearrival_location(text, text, double precision, double precision) to anon, authenticated;
