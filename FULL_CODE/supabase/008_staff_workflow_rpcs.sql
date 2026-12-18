-- Staff workflow RPCs used by Queue, Bed Board, Ambulances and public status pages.
-- Run after the base schema and migrations 003–007.

-- Older Appendix A projects did not include these stage/audit display columns.
alter table public.visits add column if not exists stage_changed_by uuid default auth.uid();
alter table public.visits add column if not exists stage_changed_by_name text;
alter table public.visits add column if not exists visit_notes text not null default '';

create or replace function public.set_visit_stage(
  p_visit uuid, p_stage text, p_actor_name text
) returns boolean
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare old_stage text; changed integer;
begin
  if not public.is_staff()
    or p_stage not in ('on_the_way','waiting','called','with_doctor','in_bed','completed','left') then
    return false;
  end if;

  select stage into old_stage from public.visits where id = p_visit for update;
  if not found then return false; end if;

  update public.visits
     set stage = p_stage, stage_changed_at = now(), stage_changed_by = auth.uid(),
         stage_changed_by_name = left(coalesce(p_actor_name, 'Staff'), 80)
   where id = p_visit;
  get diagnostics changed = row_count;

  if changed = 1 then
    insert into public.audit_log(actor_name, action, target, details)
    values (left(coalesce(p_actor_name, 'Staff'), 80), 'visit_stage_changed', p_visit::text,
      jsonb_build_object('from', old_stage, 'to', p_stage));
  end if;
  return changed = 1;
end;
$$;

create or replace function public.hold_bed(p_bed uuid, p_name text) returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare changed integer; bed_label text;
begin
  if not public.is_staff() then return false; end if;
  update public.beds
     set status = 'held', held_by = auth.uid(), held_by_name = left(coalesce(p_name, 'Staff'), 80),
         held_until = now() + interval '90 seconds'
   where id = p_bed and enabled
     and (status = 'free' or (status = 'held' and held_until < now()));
  get diagnostics changed = row_count;
  if changed = 1 then
    select label into bed_label from public.beds where id = p_bed;
    insert into public.audit_log(actor_name, action, target, details)
    values (left(coalesce(p_name, 'Staff'), 80), 'bed_hold', p_bed::text, jsonb_build_object('label', bed_label));
  end if;
  return changed = 1;
end;
$$;

create or replace function public.cancel_bed(p_bed uuid) returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare changed integer; bed_label text;
begin
  if not public.is_staff() then return false; end if;
  update public.beds
     set status = 'free', held_by = null, held_by_name = null, held_until = null
   where id = p_bed and status = 'held' and held_by = auth.uid() and held_until > now();
  get diagnostics changed = row_count;
  if changed = 1 then
    select label into bed_label from public.beds where id = p_bed;
    insert into public.audit_log(actor_name, action, target, details)
    values (coalesce(auth.jwt() -> 'app_metadata' ->> 'staff_id', 'Staff'), 'bed_hold_cancelled', p_bed::text,
      jsonb_build_object('label', bed_label));
  end if;
  return changed = 1;
end;
$$;

create or replace function public.confirm_bed(p_bed uuid, p_visit uuid) returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare changed integer; bed_label text;
begin
  if not public.is_staff() then return false; end if;
  update public.beds set status = 'occupied', visit_id = p_visit, held_until = null
   where id = p_bed and status = 'held' and held_by = auth.uid() and held_until > now();
  get diagnostics changed = row_count;
  if changed = 1 then
    update public.visits set bed_id = p_bed, stage = 'in_bed', stage_changed_at = now(),
      stage_changed_by = auth.uid(), stage_changed_by_name = coalesce(auth.jwt() -> 'app_metadata' ->> 'staff_id', 'Staff')
     where id = p_visit;
    select label into bed_label from public.beds where id = p_bed;
    insert into public.audit_log(actor_name, action, target, details)
    values (coalesce(auth.jwt() -> 'app_metadata' ->> 'staff_id', 'Staff'), 'bed_confirmed', p_bed::text,
      jsonb_build_object('label', bed_label, 'visit_id', p_visit));
  end if;
  return changed = 1;
end;
$$;

create or replace function public.driver_update(
  p_token text, p_lat double precision, p_lng double precision, p_status text
) returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_catalog
as $$
declare changed integer;
begin
  if p_status not in ('accepted','on_the_way','arrived')
    or (p_lat is not null and p_lat not between -90 and 90)
    or (p_lng is not null and p_lng not between -180 and 180) then
    return false;
  end if;
  update public.ambulance_trips
     set lat = coalesce(p_lat, lat), lng = coalesce(p_lng, lng), status = p_status, updated_at = now()
   where token_hash = encode(digest(p_token, 'sha256'), 'hex')
     and expires_at > now() and status <> 'arrived';
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.get_case_status(p_code text)
returns table(stage text, provisional_level text)
language sql
security definer
set search_path = public, pg_catalog
as $$
  select c.stage, c.provisional_level from public.pre_arrival c where c.case_code = p_code limit 1
$$;

revoke all on function public.set_visit_stage(uuid,text,text) from public;
revoke all on function public.hold_bed(uuid,text) from public;
revoke all on function public.cancel_bed(uuid) from public;
revoke all on function public.confirm_bed(uuid,uuid) from public;
revoke all on function public.driver_update(text,double precision,double precision,text) from public;
revoke all on function public.get_case_status(text) from public;
grant execute on function public.set_visit_stage(uuid,text,text) to authenticated;
grant execute on function public.hold_bed(uuid,text) to authenticated;
grant execute on function public.cancel_bed(uuid) to authenticated;
grant execute on function public.confirm_bed(uuid,uuid) to authenticated;
grant execute on function public.driver_update(text,double precision,double precision,text) to anon;
grant execute on function public.get_case_status(text) to anon;
