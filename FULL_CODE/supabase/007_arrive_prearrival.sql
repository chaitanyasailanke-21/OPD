-- Register an existing public pre-arrival notice as a staff visit.
-- Run this delta in the Supabase SQL Editor if the Arrived queue action reports a missing RPC.
create or replace function public.arrive_prearrival(p_case uuid)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  arrival_case public.pre_arrival%rowtype;
  new_visit_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Staff access required';
  end if;

  select * into arrival_case
    from public.pre_arrival
   where id = p_case and arrived = false
   for update;

  if not found then
    raise exception 'Arrival case unavailable';
  end if;

  insert into public.visits (
    display_name, age_years, sex, arrival_mode, vitals, complaint, tags,
    stage, provisional, created_by
  ) values (
    arrival_case.name,
    arrival_case.age,
    arrival_case.sex,
    arrival_case.travel_mode,
    jsonb_build_object(
      'self_reported_unverified', true,
      'sbp', arrival_case.self_sbp,
      'dbp', arrival_case.self_dbp,
      'hr', arrival_case.self_hr
    ),
    concat_ws(' — ', array_to_string(arrival_case.emergency_types, ', '), arrival_case.description, arrival_case.transfer_note),
    arrival_case.emergency_types,
    'waiting',
    true,
    auth.uid()
  ) returning id into new_visit_id;

  -- Marking arrived also clears location and its token through the existing migration trigger.
  update public.pre_arrival
     set arrived = true, stage = 'arrived', lat = null, lng = null
   where id = arrival_case.id;

  insert into public.audit_log (actor_name, action, target, details)
  values (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'staff_id', 'Staff'),
    'pre_arrival_arrived',
    arrival_case.case_code,
    jsonb_build_object('visit_id', new_visit_id)
  );

  return new_visit_id;
end;
$$;

revoke all on function public.arrive_prearrival(uuid) from public;
grant execute on function public.arrive_prearrival(uuid) to authenticated;
