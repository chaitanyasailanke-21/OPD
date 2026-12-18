-- Proposed security delta. Review and apply only after schema.sql and
-- 003_limit_anon_inserts.sql. This file is NOT applied to a live database.

-- Remove the existing broad anon INSERT policy from the public forms. Staff
-- workflows remain available to authenticated users; anonymous rows must pass
-- the existing restrictive 003 validation guard as well as this policy.
drop policy if exists public_insert_prearrival on public.pre_arrival;
create policy public_insert_prearrival on public.pre_arrival
  for insert to anon, authenticated
  with check (
    auth.role() <> 'anon'
    or (
      char_length(trim(coalesce(name, ''))) between 1 and 80
      and age between 0 and 120
      and sex in ('M', 'F', 'Other')
      and travel_mode in ('Ambulance', 'Private vehicle', 'Taxi or rideshare', 'Walking', 'Other')
      and cardinality(coalesce(emergency_types, '{}'::text[])) <= 6
      and coalesce(website, '') = ''
      and (description is null or char_length(trim(description)) between 3 and 500)
      and (transfer_note is null or char_length(trim(transfer_note)) between 3 and 500)
      and (manual_address is null or char_length(trim(manual_address)) between 3 and 500)
      and (lat is null or lat between -90 and 90)
      and (lng is null or lng between -180 and 180)
      and coalesce(stage, 'received') = 'received'
      and coalesce(arrived, false) = false
    )
  );

drop policy if exists public_insert_contact on public.contact_messages;
create policy public_insert_contact on public.contact_messages
  for insert to anon, authenticated
  with check (
    auth.role() <> 'anon'
    or (
      char_length(trim(coalesce(name, ''))) between 1 and 80
      and topic in ('General enquiry', 'Grievance', 'Feedback', 'Technical issue')
      and char_length(trim(coalesce(message, ''))) between 3 and 1000
      and coalesce(website, '') = ''
      and public.public_text_has_no_contact_data(name)
      and public.public_text_has_no_contact_data(topic)
      and public.public_text_has_no_contact_data(message)
    )
  );

-- Persistent per-staff budget for optional third-party symptom matching.
-- Neither complaint text nor request payloads are stored in this table.
create table if not exists public.staff_ai_request_attempts (
  user_id uuid not null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists staff_ai_request_attempts_user_time_idx
  on public.staff_ai_request_attempts (user_id, created_at desc);
alter table public.staff_ai_request_attempts enable row level security;
revoke all on table public.staff_ai_request_attempts from public, anon, authenticated;

create or replace function public.consume_staff_ai_budget()
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if coalesce(auth.role(), 'anon') <> 'authenticated'
     or v_user_id is null
     or not public.is_staff() then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 761203));
  delete from public.staff_ai_request_attempts
    where created_at < clock_timestamp() - interval '10 minutes';
  select count(*) into v_count
    from public.staff_ai_request_attempts
    where user_id = v_user_id
      and created_at >= clock_timestamp() - interval '10 minutes';
  if v_count >= 10 then
    return false;
  end if;
  insert into public.staff_ai_request_attempts(user_id) values (v_user_id);
  return true;
end;
$$;
revoke all on function public.consume_staff_ai_budget() from public;
grant execute on function public.consume_staff_ai_budget() to authenticated;
