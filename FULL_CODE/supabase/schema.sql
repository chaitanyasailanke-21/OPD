-- OPD prototype schema. Run once in Supabase SQL Editor.
-- No phone or contact details are collected for pre-arrival cases.
create extension if not exists pgcrypto;

create or replace function public.staff_role() returns text
language sql stable as $$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') $$;
create or replace function public.is_staff() returns boolean
language sql stable as $$ select public.staff_role() in ('nurse', 'admin') $$;
create or replace function public.is_admin() returns boolean
language sql stable as $$ select public.staff_role() = 'admin' $$;

create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  display_name text, age_years int, age_months int, sex text, pregnant text, arrival_mode text,
  vitals jsonb not null default '{}', complaint text not null default '', known_conditions text not null default '',
  tags text[] not null default '{}', level text, department text, red_flags text[] not null default '{}',
  reasons jsonb not null default '[]', rule_ids text[] not null default '{}',
  stage text not null default 'waiting', stage_changed_at timestamptz not null default now(),
  stage_changed_by uuid default auth.uid(), stage_changed_by_name text,
  visit_notes text not null default '',
  overridden boolean not null default false, override_reason text, provisional boolean not null default false,
  bed_id uuid, created_by uuid default auth.uid()
);
create table if not exists public.beds (
  id uuid primary key default gen_random_uuid(), ward text not null, row_label text,
  label text not null, care_level text not null default 'general', equipment text[] not null default '{}',
  enabled boolean not null default true, status text not null default 'free'
    check (status in ('free','held','occupied','cleaning')),
  held_by uuid, held_by_name text, held_until timestamptz, visit_id uuid references public.visits(id)
);
create unique index if not exists beds_ward_label_unique on public.beds(ward, label);
create table if not exists public.ambulance_trips (
  id uuid primary key default gen_random_uuid(), ambulance_no text not null,
  patient_ref text not null default 'Unknown patient', status text not null default 'requested',
  lat double precision, lng double precision, updated_at timestamptz not null default now(),
  token_hash text not null, expires_at timestamptz not null, created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.pre_arrival (
  id uuid primary key default gen_random_uuid(), case_code text not null unique
    default substr(encode(gen_random_bytes(12), 'hex'), 1, 20),
  created_at timestamptz not null default now(), name text not null check (char_length(name) between 1 and 80),
  age int check (age between 0 and 120), sex text check (sex in ('M','F','Other')),
  travel_mode text check (char_length(travel_mode) <= 80), emergency_types text[] not null default '{}', description text check (char_length(description) <= 1000),
  self_sbp int check (self_sbp between 0 and 300), self_dbp int check (self_dbp between 0 and 200),
  self_hr int check (self_hr between 0 and 300), transfer_note text check (char_length(transfer_note) <= 1000),
  lat double precision check (lat between -90 and 90), lng double precision check (lng between -180 and 180),
  manual_address text check (char_length(manual_address) <= 500),
  provisional_level text, stage text not null default 'received', arrived boolean not null default false
);
create table if not exists public.audit_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(),
  actor uuid default auth.uid(), actor_name text, action text not null, target text, details jsonb
);
create table if not exists public.settings (key text primary key, value jsonb not null);
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  name text check (char_length(name) <= 80), topic text, message text check (char_length(message) <= 2000)
);

alter table public.visits enable row level security;
alter table public.beds enable row level security;
alter table public.ambulance_trips enable row level security;
alter table public.pre_arrival enable row level security;
alter table public.audit_log enable row level security;
alter table public.settings enable row level security;
alter table public.contact_messages enable row level security;

drop policy if exists staff_all_visits on public.visits;
create policy staff_all_visits on public.visits for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists staff_all_beds on public.beds;
drop policy if exists staff_read_beds on public.beds;
drop policy if exists admin_manage_beds on public.beds;
create policy staff_all_beds on public.beds for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists staff_all_trips on public.ambulance_trips;
create policy staff_all_trips on public.ambulance_trips for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists staff_read_prearrival on public.pre_arrival;
create policy staff_read_prearrival on public.pre_arrival for select to authenticated using (public.is_staff());
drop policy if exists staff_update_prearrival on public.pre_arrival;
create policy staff_update_prearrival on public.pre_arrival for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
drop policy if exists public_insert_prearrival on public.pre_arrival;
create policy public_insert_prearrival on public.pre_arrival for insert to anon, authenticated with check (true);
drop policy if exists admin_cleanup_live_check_prearrival on public.pre_arrival;
create policy admin_cleanup_live_check_prearrival on public.pre_arrival for delete to authenticated
  using (public.is_admin() and name like 'LIVE_CHECK:%');
drop policy if exists staff_insert_audit on public.audit_log;
create policy staff_insert_audit on public.audit_log for insert to authenticated with check (public.is_staff());
drop policy if exists public_log_failed_signin on public.audit_log;
create policy public_log_failed_signin on public.audit_log for insert to anon
  with check (actor is null and action='login_failure' and target='staff-login' and details is null);
drop policy if exists admin_read_audit on public.audit_log;
create policy admin_read_audit on public.audit_log for select to authenticated using (public.is_admin());
drop policy if exists staff_read_visit_audit on public.audit_log;
drop policy if exists staff_read_settings on public.settings;
create policy staff_read_settings on public.settings for select to authenticated using (public.is_staff());
drop policy if exists admin_write_settings on public.settings;
create policy admin_write_settings on public.settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists public_insert_contact on public.contact_messages;
create policy public_insert_contact on public.contact_messages for insert to anon, authenticated with check (true);
drop policy if exists admin_read_contact on public.contact_messages;
create policy admin_read_contact on public.contact_messages for select to authenticated using (public.is_admin());
drop policy if exists admin_cleanup_live_check_contact on public.contact_messages;
create policy admin_cleanup_live_check_contact on public.contact_messages for delete to authenticated
  using (public.is_admin() and name like 'LIVE_CHECK:%');

-- Anonymous pre-arrival creation is scoped to a validated RPC, not table INSERT access.
create or replace function public.create_pre_arrival(
  p_name text, p_age int, p_sex text, p_travel_mode text, p_emergency_types text[],
  p_description text, p_self_sbp int, p_self_dbp int, p_self_hr int,
  p_transfer_note text, p_lat double precision, p_lng double precision, p_manual_address text
) returns table(case_code text)
language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(p_name)) not between 1 and 80 or p_age not between 0 and 120
    or p_sex not in ('M','F','Other') or char_length(coalesce(p_description,'')) > 1000
    or char_length(coalesce(p_transfer_note,'')) > 1000 or char_length(coalesce(p_travel_mode,'')) > 80
    or char_length(coalesce(p_manual_address,'')) > 500
    or (p_self_sbp is not null and p_self_sbp not between 0 and 300)
    or (p_self_dbp is not null and p_self_dbp not between 0 and 200)
    or (p_self_hr is not null and p_self_hr not between 0 and 300)
    or (p_lat is not null and p_lat not between -90 and 90)
    or (p_lng is not null and p_lng not between -180 and 180) then
    raise exception 'Invalid pre-arrival details';
  end if;
  return query insert into public.pre_arrival as c
    (name, age, sex, travel_mode, emergency_types, description, self_sbp, self_dbp, self_hr,
     transfer_note, lat, lng, manual_address)
    values (trim(p_name), p_age, p_sex, p_travel_mode, coalesce(p_emergency_types,'{}'), p_description,
      p_self_sbp, p_self_dbp, p_self_hr, p_transfer_note, p_lat, p_lng, p_manual_address)
    returning c.case_code;
end $$;
revoke all on function public.create_pre_arrival(text,int,text,text,text[],text,int,int,int,text,double precision,double precision,text) from public;
grant execute on function public.create_pre_arrival(text,int,text,text,text[],text,int,int,int,text,double precision,double precision,text) to anon, authenticated;

create or replace function public.hold_bed(p_bed uuid, p_name text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int; bed_label text;
begin
  if not public.is_staff() then return false; end if;
  update public.beds set status='held', held_by=auth.uid(), held_by_name=left(p_name,80),
    held_until=now()+interval '90 seconds'
  where id=p_bed and enabled and (status='free' or (status='held' and held_until < now()));
  get diagnostics n = row_count;
  if n=1 then
    select label into bed_label from public.beds where id=p_bed;
    insert into public.audit_log(actor_name, action, target, details) values (left(p_name,80),'bed_hold',p_bed::text,jsonb_build_object('label',bed_label));
  end if;
  return n = 1;
end $$;
create or replace function public.cancel_bed(p_bed uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int; bed_label text;
begin
  if not public.is_staff() then return false; end if;
  update public.beds set status='free', held_by=null, held_by_name=null, held_until=null
    where id=p_bed and status='held' and held_by=auth.uid() and held_until>now();
  get diagnostics n=row_count;
  if n=1 then
    select label into bed_label from public.beds where id=p_bed;
    insert into public.audit_log(actor_name, action, target, details) values (coalesce(auth.jwt()->'app_metadata'->>'staff_id','Staff'),'bed_hold_cancelled',p_bed::text,jsonb_build_object('label',bed_label));
  end if;
  return n=1;
end $$;

create or replace function public.set_visit_stage(p_visit uuid, p_stage text, p_actor_name text) returns boolean
language plpgsql security invoker as $$
declare old_stage text; n int;
begin
  if not public.is_staff() or p_stage not in ('on_the_way','waiting','called','with_doctor','in_bed','completed','left') then return false; end if;
  select stage into old_stage from public.visits where id=p_visit for update;
  if not found then return false; end if;
  update public.visits set stage=p_stage, stage_changed_at=now(), stage_changed_by=auth.uid(), stage_changed_by_name=left(coalesce(p_actor_name,'Staff'),80)
    where id=p_visit;
  get diagnostics n=row_count;
  if n=1 then insert into public.audit_log(actor_name, action, target, details)
    values (left(coalesce(p_actor_name,'Staff'),80), 'visit_stage_changed', p_visit::text, jsonb_build_object('from',old_stage,'to',p_stage)); end if;
  return n=1;
end $$;
create or replace function public.confirm_bed(p_bed uuid, p_visit uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int; bed_label text;
begin
  if not public.is_staff() then return false; end if;
  update public.beds set status='occupied', visit_id=p_visit, held_until=null
    where id=p_bed and status='held' and held_by=auth.uid() and held_until>now();
  get diagnostics n = row_count;
  if n=1 then
    update public.visits set bed_id=p_bed, stage='in_bed', stage_changed_at=now(), stage_changed_by=auth.uid(), stage_changed_by_name=coalesce(auth.jwt()->'app_metadata'->>'staff_id','Staff') where id=p_visit;
    select label into bed_label from public.beds where id=p_bed;
    insert into public.audit_log(actor_name, action, target, details) values (coalesce(auth.jwt()->'app_metadata'->>'staff_id','Staff'),'bed_confirmed',p_bed::text,jsonb_build_object('label',bed_label,'visit_id',p_visit));
  end if;
  return n=1;
end $$;

create or replace function public.driver_update(p_token text, p_lat double precision,
  p_lng double precision, p_status text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare n int;
begin
  if p_status not in ('accepted','on_the_way','arrived') then return false; end if;
  if (p_lat is not null and p_lat not between -90 and 90)
    or (p_lng is not null and p_lng not between -180 and 180) then return false; end if;
  update public.ambulance_trips set lat=coalesce(p_lat,lat), lng=coalesce(p_lng,lng), status=p_status, updated_at=now()
  where token_hash=encode(digest(p_token,'sha256'),'hex') and expires_at>now() and status<>'arrived';
  get diagnostics n=row_count; return n=1;
end $$;
create or replace function public.get_case_status(p_code text) returns table(stage text, provisional_level text)
language sql security definer set search_path = public as $$
  select c.stage, c.provisional_level from public.pre_arrival c where c.case_code=p_code limit 1 $$;

create or replace function public.arrive_prearrival(p_case uuid) returns uuid
language plpgsql security invoker as $$
declare c public.pre_arrival%rowtype; v_id uuid;
begin
  if not public.is_staff() then raise exception 'Staff access required'; end if;
  select * into c from public.pre_arrival where id=p_case and arrived=false for update;
  if not found then raise exception 'Arrival case unavailable'; end if;
  insert into public.visits(display_name, age_years, sex, arrival_mode, vitals, complaint, tags,
    stage, provisional, created_by)
  values (c.name, c.age, c.sex, c.travel_mode,
    jsonb_build_object('self_reported_unverified', true, 'sbp', c.self_sbp, 'dbp', c.self_dbp, 'hr', c.self_hr),
    concat_ws(' — ', array_to_string(c.emergency_types, ', '), c.description, c.transfer_note),
    c.emergency_types, 'waiting', true, auth.uid()) returning id into v_id;
  update public.pre_arrival set arrived=true, stage='arrived', lat=null, lng=null where id=c.id;
  insert into public.audit_log(actor_name, action, target, details)
    values (c.name, 'pre_arrival_arrived', c.case_code, jsonb_build_object('visit_id', v_id));
  return v_id;
end $$;
revoke all on function public.driver_update(text,double precision,double precision,text) from public;
revoke all on function public.get_case_status(text) from public;
grant execute on function public.driver_update(text,double precision,double precision,text) to anon;
grant execute on function public.get_case_status(text) to anon;
revoke all on function public.arrive_prearrival(uuid) from public;
grant execute on function public.arrive_prearrival(uuid) to authenticated;
revoke all on function public.set_visit_stage(uuid,text,text) from public;
grant execute on function public.set_visit_stage(uuid,text,text) to authenticated;
revoke all on function public.cancel_bed(uuid) from public;
grant execute on function public.cancel_bed(uuid) to authenticated;

alter publication supabase_realtime add table public.visits, public.beds, public.ambulance_trips, public.pre_arrival;
