-- Staff-controlled hospital transfers plus durable, append-only exit history.
-- Run once in the Supabase SQL Editor after the existing schema migrations.

alter table public.visits add column if not exists visit_code text;
update public.visits
   set visit_code = coalesce(nullif(reasons ->> 'visit_code', ''), 'OPD-' || upper(substr(replace(id::text, '-', ''), 1, 8)))
 where visit_code is null;
create unique index if not exists visits_visit_code_unique on public.visits(visit_code);

create sequence if not exists public.transfer_request_reference_seq;

create table if not exists public.transfer_requests (
  id uuid primary key default gen_random_uuid(),
  reference_no text not null unique,
  visit_id uuid not null references public.visits(id),
  visit_code text not null,
  patient_name text not null,
  patient_age integer,
  patient_sex text,
  chief_complaint text,
  red_flags text[] not null default '{}',
  triage_level smallint not null check (triage_level between 1 and 5),
  origin_hospital text not null default 'Chandrapuri District Hospital',
  target_hospital text not null check (char_length(target_hospital) between 2 and 120),
  clinical_indication text not null check (char_length(clinical_indication) between 5 and 1000),
  transport_mode text not null check (transport_mode in ('Advanced Life Support (ALS)', 'Basic Life Support (BLS)', 'Critical Care Transport (CCT)', 'Standard Medical Van')),
  status text not null default 'pending_review' check (status in ('pending_review', 'accepted', 'declined', 'in_transit', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  exited_at timestamptz,
  created_by uuid not null default auth.uid(),
  updated_by_name text
);
create index if not exists transfer_requests_priority_created_idx on public.transfer_requests(triage_level, created_at)
  where status in ('pending_review', 'accepted', 'in_transit');

create table if not exists public.visit_exit_logs (
  id bigint generated always as identity primary key,
  visit_id uuid not null references public.visits(id),
  visit_code text not null,
  patient_name text not null,
  patient_age integer,
  triage_level text,
  department text,
  arrival_at timestamptz not null,
  exit_at timestamptz not null,
  disposition text not null,
  destination_hospital text,
  recorded_by text
);
alter table public.visit_exit_logs add column if not exists patient_sex text;
alter table public.visit_exit_logs add column if not exists chief_complaint text;
alter table public.visit_exit_logs add column if not exists red_flags text[] not null default '{}';
create unique index if not exists visit_exit_logs_once_per_exit on public.visit_exit_logs(visit_id, exit_at);

alter table public.transfer_requests enable row level security;
alter table public.visit_exit_logs enable row level security;
grant select, insert, update on public.transfer_requests to authenticated;
grant select on public.visit_exit_logs to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='transfer_requests' and policyname='staff_all_transfer_requests') then
    execute 'create policy staff_all_transfer_requests on public.transfer_requests for all to authenticated using (public.is_staff()) with check (public.is_staff())';
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='visit_exit_logs' and policyname='staff_read_visit_exit_logs') then
    execute 'create policy staff_read_visit_exit_logs on public.visit_exit_logs for select to authenticated using (public.is_staff())';
  end if;
end $$;

create or replace function public.record_visit_exit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare transfer_destination text;
begin
  if new.stage in ('left', 'completed') and old.stage not in ('left', 'completed') then
    select target_hospital into transfer_destination
      from public.transfer_requests
     where visit_id = new.id and status = 'in_transit'
     order by exited_at desc nulls last limit 1;
    insert into public.visit_exit_logs(
      visit_id, visit_code, patient_name, patient_age, patient_sex, chief_complaint, red_flags, triage_level, department,
      arrival_at, exit_at, disposition, destination_hospital, recorded_by
    ) values (
      new.id, coalesce(new.visit_code, 'OPD-' || upper(substr(replace(new.id::text, '-', ''), 1, 8))),
      coalesce(new.display_name, 'Unknown patient'), new.age_years, new.sex, new.complaint, coalesce(new.red_flags,'{}'), new.level, new.department,
      new.created_at, new.stage_changed_at,
      case when transfer_destination is not null then 'Transferred' when new.stage = 'completed' then 'Completed' else 'Left hospital' end,
      transfer_destination, new.stage_changed_by_name
    ) on conflict (visit_id, exit_at) do nothing;
  end if;
  return new;
end;
$$;

do $$ begin
  if not exists (select 1 from pg_trigger where tgname='visits_record_exit_log' and not tgisinternal) then
    execute 'create trigger visits_record_exit_log after update of stage on public.visits for each row execute function public.record_visit_exit()';
  end if;
end $$;

-- Preserve exit history for visits that had already left before this migration.
insert into public.visit_exit_logs(visit_id, visit_code, patient_name, patient_age, patient_sex, chief_complaint, red_flags, triage_level, department, arrival_at, exit_at, disposition, recorded_by)
select id, coalesce(visit_code, 'OPD-' || upper(substr(replace(id::text, '-', ''), 1, 8))),
       coalesce(display_name, 'Unknown patient'), age_years, sex, complaint, coalesce(red_flags,'{}'), level, department, created_at, stage_changed_at,
       case when stage='completed' then 'Completed' else 'Left hospital' end, stage_changed_by_name
  from public.visits where stage in ('left', 'completed')
on conflict (visit_id, exit_at) do nothing;

create or replace function public.create_transfer_request(
  p_visit uuid, p_target_hospital text, p_indication text, p_transport_mode text
) returns table(id uuid, reference_no text, triage_level smallint)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare v_visit public.visits%rowtype; v_level smallint; v_ref text;
begin
  if not public.is_staff() then raise exception 'Staff access required'; end if;
  if char_length(trim(coalesce(p_target_hospital,''))) not between 2 and 120
    or char_length(trim(coalesce(p_indication,''))) not between 5 and 1000
    or p_transport_mode not in ('Advanced Life Support (ALS)', 'Basic Life Support (BLS)', 'Critical Care Transport (CCT)', 'Standard Medical Van') then
    raise exception 'Invalid transfer details';
  end if;
  select * into v_visit from public.visits where visits.id=p_visit for update;
  if not found then raise exception 'Visit not found'; end if;
  if v_visit.stage in ('left','completed') then raise exception 'Visit has already exited the hospital'; end if;
  if coalesce(v_visit.visit_code, v_visit.reasons ->> 'visit_code') is null then raise exception 'Visit ID is unavailable'; end if;
  if coalesce(v_visit.level,'') !~ '^[1-5]$' then raise exception 'Triage level is required before transfer'; end if;
  v_level := v_visit.level::smallint;
  if exists (select 1 from public.transfer_requests where visit_id=p_visit and status in ('pending_review','accepted','in_transit')) then
    raise exception 'An active transfer already exists for this visit';
  end if;
  v_ref := 'TRF-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.transfer_request_reference_seq')::text, 5, '0');
  return query insert into public.transfer_requests(
    reference_no, visit_id, visit_code, patient_name, patient_age, triage_level,
    target_hospital, clinical_indication, transport_mode, created_by, updated_by_name
  ) values (
    v_ref, v_visit.id, coalesce(v_visit.visit_code, v_visit.reasons ->> 'visit_code'),
    coalesce(v_visit.display_name,'Unknown patient'), v_visit.age_years, v_level,
    trim(p_target_hospital), trim(p_indication), p_transport_mode, auth.uid(),
    coalesce(auth.jwt()->'app_metadata'->>'staff_id','Staff')
  ) returning transfer_requests.id, transfer_requests.reference_no, transfer_requests.triage_level;
  insert into public.audit_log(actor_name, action, target, details)
    values (coalesce(auth.jwt()->'app_metadata'->>'staff_id','Staff'), 'transfer_requested', p_visit::text,
      jsonb_build_object('reference_no',v_ref,'target_hospital',trim(p_target_hospital),'triage_level',v_level));
end;
$$;

create or replace function public.set_transfer_status(p_transfer uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare current_request public.transfer_requests%rowtype; changed integer; actor_name text;
begin
  if not public.is_staff() then return false; end if;
  if p_status not in ('accepted','declined','in_transit','completed','cancelled') then return false; end if;
  select * into current_request from public.transfer_requests where id=p_transfer for update;
  if not found then return false; end if;
  if not ((current_request.status='pending_review' and p_status in ('accepted','declined','cancelled'))
       or (current_request.status='accepted' and p_status in ('in_transit','cancelled'))
       or (current_request.status='in_transit' and p_status='completed')) then return false; end if;
  actor_name := coalesce(auth.jwt()->'app_metadata'->>'staff_id','Staff');
  update public.transfer_requests set status=p_status, updated_at=now(), updated_by_name=actor_name,
         exited_at=case when p_status='in_transit' then now() else exited_at end
   where id=p_transfer;
  get diagnostics changed = row_count;
  if changed <> 1 then return false; end if;
  if p_status='in_transit' then
    update public.visits set stage='left', stage_changed_at=now(), stage_changed_by=auth.uid(), stage_changed_by_name=actor_name
     where id=current_request.visit_id and stage not in ('left','completed');
    get diagnostics changed = row_count;
    if changed <> 1 then raise exception 'Visit is no longer eligible for transfer'; end if;
  end if;
  insert into public.audit_log(actor_name, action, target, details)
    values (actor_name, 'transfer_status_changed', current_request.visit_id::text,
      jsonb_build_object('reference_no',current_request.reference_no,'from',current_request.status,'to',p_status,'target_hospital',current_request.target_hospital));
  return true;
end;
$$;

revoke all on function public.create_transfer_request(uuid,text,text,text) from public;
revoke all on function public.set_transfer_status(uuid,text) from public;
grant execute on function public.create_transfer_request(uuid,text,text,text) to authenticated;
grant execute on function public.set_transfer_status(uuid,text) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='transfer_requests') then
    execute 'alter publication supabase_realtime add table public.transfer_requests';
  end if;
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='visit_exit_logs') then
    execute 'alter publication supabase_realtime add table public.visit_exit_logs';
  end if;
end $$;
