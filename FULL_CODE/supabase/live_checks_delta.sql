-- Apply after the base Appendix A schema. Limits public insertion to validated fields;
-- no public read policy is added. LIVE_CHECK cleanup is restricted to marked test rows.
drop policy if exists staff_read_beds on public.beds;
drop policy if exists admin_manage_beds on public.beds;
drop policy if exists staff_all_beds on public.beds;
create policy staff_all_beds on public.beds for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists staff_read_visit_audit on public.audit_log;
drop policy if exists public_log_failed_signin on public.audit_log;
create policy public_log_failed_signin on public.audit_log for insert to anon
  with check (actor is null and action='login_failure' and target='staff-login' and details is null);

drop policy if exists public_insert_prearrival on public.pre_arrival;
create policy public_insert_prearrival on public.pre_arrival for insert to anon, authenticated
  with check (true);
drop policy if exists admin_cleanup_live_check_prearrival on public.pre_arrival;
create policy admin_cleanup_live_check_prearrival on public.pre_arrival for delete to authenticated
  using (public.is_admin() and name like 'LIVE_CHECK:%');

drop policy if exists admin_cleanup_live_check_contact on public.contact_messages;
create policy admin_cleanup_live_check_contact on public.contact_messages for delete to authenticated
  using (public.is_admin() and name like 'LIVE_CHECK:%');
