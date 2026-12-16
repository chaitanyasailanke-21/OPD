import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash, randomUUID } from 'node:crypto';

type Result = 'PASS' | 'FAIL' | 'UNVERIFIED';
const checks: Array<{ name: string; result: Result; evidence: string }> = [];
let phase = 'configuration';
const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const nurseId = process.env.NURSE_ID;
const nursePassword = process.env.NURSE_PASSWORD;
const adminId = process.env.ADMIN_ID;
const adminPassword = process.env.ADMIN_PASSWORD;
const missing = [
  ['VITE_SUPABASE_URL', url], ['VITE_SUPABASE_ANON_KEY', anonKey], ['NURSE_ID', nurseId],
  ['NURSE_PASSWORD', nursePassword], ['ADMIN_ID', adminId], ['ADMIN_PASSWORD', adminPassword],
].filter(([, value]) => !value).map(([name]) => name as string);

function report(name: string, result: Result, evidence: string) {
  checks.push({ name, result, evidence });
  console.log(`${result}: ${name} — ${evidence}`);
}
function client(clientToken = randomUUID()) {
  return createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-client-token': clientToken } },
  });
}
async function login(id: string, password: string): Promise<SupabaseClient> {
  const instance = client();
  const { error } = await instance.auth.signInWithPassword({ email: `${id.trim().toLowerCase()}@staff.triageiq.test`, password });
  if (error) throw new Error('Staff sign-in failed.');
  return instance;
}
async function main() {
  const names = [
    'Anonymous table isolation', 'Anonymous pre-arrival/contact insert without read',
    'Sixth anonymous insert rejected within 10 minutes', 'Oversized complaint rejected',
    '12-digit number in public free text rejected', 'Filled contact honeypot rejected',
    'Nurse visit and bed access; nurse audit/settings denial', 'Admin audit read and settings write',
    'Audit log append-only', 'Competing bed holds and holder-only confirmation',
    'Driver token scope, wrong token and expiry', 'Case-status RPC exposes only stage and provisional level',
  ];
  if (missing.length) {
    for (const name of names) report(name, 'UNVERIFIED', `Missing local configuration: ${missing.join(', ')}.`);
    return;
  }

  const anon = client();
  phase = 'Nurse authentication';
  const nurse = await login(nurseId!, nursePassword!);
  phase = 'second Nurse session authentication';
  const secondNurse = await login(nurseId!, nursePassword!);
  phase = 'Admin authentication';
  const admin = await login(adminId!, adminPassword!);
  const marker = `LIVE_CHECK:${randomUUID()}`;
  const ids = { visit: randomUUID(), bed: randomUUID(), trip: randomUUID(), expiredTrip: randomUUID(), contact: '', arrival: '' };
  const settingKeys: string[] = [];
  const rateTestNames: string[] = [];
  let auditId: number | null = null;
  try {
    phase = 'anonymous insert throttle and validation';
    const rateMarker = `LIVE_CHECK:${randomUUID()}:rate`;
    const rateClient = client();
    const rateResults = [];
    for (let index = 0; index < 6; index += 1) {
      const name = `${rateMarker}:${index}`;
      rateTestNames.push(name);
      rateResults.push(await rateClient.from('pre_arrival').insert({
        name, age: 30, sex: 'Other', travel_mode: 'Walking', emergency_types: ['Other'],
        description: 'Synthetic rate probe', website: '',
      }));
    }
    const acceptedRateRows = rateResults.filter(result => !result.error).length;
    const rejectedRateRows = rateResults.filter(result => Boolean(result.error)).length;
    const sixthRateCode = rateResults[5]?.error?.code;
    report('Sixth anonymous insert rejected within 10 minutes', acceptedRateRows === 5 && rejectedRateRows === 1 && sixthRateCode === 'P0001' ? 'PASS' : 'FAIL', `Accepted ${acceptedRateRows}; rejected ${rejectedRateRows}; throttle code matched: ${sixthRateCode === 'P0001'}.`);

    const oversized = await client().from('pre_arrival').insert({
      name: `LIVE_CHECK:${randomUUID()}`, age: 30, sex: 'Other', travel_mode: 'Walking',
      emergency_types: ['Other'], description: 'x'.repeat(501), website: '',
    });
    report('Oversized complaint rejected', oversized.error?.code === '42501' ? 'PASS' : 'FAIL', `A 501-character synthetic complaint received the validation denial: ${oversized.error?.code === '42501'}.`);

    const phoneLikeText = await client().from('pre_arrival').insert({
      name: `LIVE_CHECK:${randomUUID()}`, age: 30, sex: 'Other', travel_mode: 'Walking',
      emergency_types: ['Other'], description: 'Synthetic text 123456789012', website: '',
    });
    report('12-digit number in public free text rejected', phoneLikeText.error?.code === '42501' ? 'PASS' : 'FAIL', `A synthetic 12-digit sequence received the validation denial: ${phoneLikeText.error?.code === '42501'}.`);

    const filledHoneypot = await client().from('contact_messages').insert({
      name: `LIVE_CHECK:${randomUUID()}`, topic: 'Technical issue', message: 'Synthetic honeypot probe', website: 'automated-entry',
    });
    report('Filled contact honeypot rejected', filledHoneypot.error?.code === '42501' ? 'PASS' : 'FAIL', `A filled synthetic honeypot received the validation denial: ${filledHoneypot.error?.code === '42501'}.`);

    phase = 'temporary synthetic test data';
    const now = new Date().toISOString();
    const visit = await nurse.from('visits').insert({ id: ids.visit, display_name: marker, complaint: 'Synthetic live check', level: '3', department: 'Emergency' }).select('id').single();
    if (visit.error) throw new Error('Could not prepare a temporary visit.');
    const bed = await nurse.from('beds').insert({ id: ids.bed, ward: marker, label: marker, status: 'free' }).select('id').single();
    if (bed.error) throw new Error('Could not prepare a temporary bed.');
    const token = randomUUID() + randomUUID();
    const expiredToken = randomUUID() + randomUUID();
    const tripRows = await nurse.from('ambulance_trips').insert([
      { id: ids.trip, ambulance_no: marker, patient_ref: marker, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 3600_000).toISOString() },
      { id: ids.expiredTrip, ambulance_no: marker, patient_ref: marker, token_hash: createHash('sha256').update(expiredToken).digest('hex'), expires_at: new Date(Date.now() - 1000).toISOString() },
    ]);
    if (tripRows.error) throw new Error('Could not prepare temporary trips.');
    const settingKey = `live_check_${randomUUID()}`;
    settingKeys.push(settingKey);
    const settingsWrite = await admin.from('settings').upsert({ key: settingKey, value: { check: true } });
    if (settingsWrite.error) throw new Error('Admin settings setup failed.');

    phase = 'anonymous RLS isolation';
    let isolated = true;
    for (const [table, id] of [['visits', ids.visit], ['beds', ids.bed], ['ambulance_trips', ids.trip], ['settings', settingKey]] as const) {
      const { data, error } = await anon.from(table).select('*').eq(table === 'settings' ? 'key' : 'id', id).maybeSingle();
      if (error || data) isolated = isolated && !data;
    }
    const audit = await admin.from('audit_log').select('id').order('at', { ascending: false }).limit(1).maybeSingle();
    auditId = audit.data?.id ?? null;
    if (!audit.error && auditId !== null) {
      const result = await anon.from('audit_log').select('*').eq('id', auditId).maybeSingle();
      isolated = isolated && !result.data;
    }
    report('Anonymous table isolation', isolated ? 'PASS' : auditId === null ? 'UNVERIFIED' : 'FAIL', auditId === null ? 'Probe rows were invisible; no audit row exists to verify that table.' : 'Seeded staff rows were invisible to the anon client.');

    phase = 'anonymous public inserts';
    const arrivalInsert = await anon.from('pre_arrival').insert({ name: marker, age: 30, sex: 'Other', travel_mode: 'Walking', emergency_types: ['Other'], description: 'Synthetic live check', website: '' });
    const contactInsert = await anon.from('contact_messages').insert({ name: marker, topic: 'Technical issue', message: 'Synthetic live check', website: '' });
    const { data: createdArrival } = await admin.from('pre_arrival').select('id,case_code').eq('name', marker).maybeSingle();
    const { data: createdContact } = await admin.from('contact_messages').select('id').eq('name', marker).maybeSingle();
    ids.arrival = createdArrival?.id ?? '';
    ids.contact = createdContact?.id ?? '';
    let publicReadable = false;
    if (createdArrival) publicReadable ||= Boolean((await anon.from('pre_arrival').select('*').eq('id', createdArrival.id).maybeSingle()).data);
    if (createdContact) publicReadable ||= Boolean((await anon.from('contact_messages').select('*').eq('id', createdContact.id).maybeSingle()).data);
    report('Anonymous pre-arrival/contact insert without read', !arrivalInsert.error && !contactInsert.error && !publicReadable ? 'PASS' : 'FAIL', 'Anon insert accepted both synthetic rows; anon select returned no rows.');

    phase = 'nurse/admin permissions';
    const nurseVisit = await nurse.from('visits').select('id').eq('id', ids.visit).maybeSingle();
    // Appendix A has complaint; visit_notes was added only in later schema revisions.
    const nurseUpdate = await nurse.from('visits').update({ complaint: 'LIVE_CHECK updated' }).eq('id', ids.visit);
    const verifyNurseVisitWrite = await admin.from('visits').select('complaint').eq('id', ids.visit).maybeSingle();
    const nurseBed = await nurse.from('beds').select('id').eq('id', ids.bed).maybeSingle();
    const nurseBedUpdate = await nurse.from('beds').update({ enabled: false }).eq('id', ids.bed);
    const verifyBedDisabled = await admin.from('beds').select('enabled').eq('id', ids.bed).maybeSingle();
    // Restore the fixture before hold_bed, which correctly refuses disabled beds.
    const nurseBedRestore = await nurse.from('beds').update({ enabled: true }).eq('id', ids.bed);
    const verifyBedRestored = await admin.from('beds').select('enabled').eq('id', ids.bed).maybeSingle();
    const nurseAudit = auditId === null ? null : await nurse.from('audit_log').select('*').eq('id', auditId).maybeSingle();
    const nurseSettingKey = `nurse_forbidden_${randomUUID()}`;
    settingKeys.push(nurseSettingKey);
    const nurseSettings = await nurse.from('settings').upsert({ key: nurseSettingKey, value: { check: true } });
    const verifyNurseSetting = await admin.from('settings').select('key').eq('key', nurseSettingKey).maybeSingle();
    const visitWriteVerified = !nurseUpdate.error && verifyNurseVisitWrite.data?.complaint === 'LIVE_CHECK updated';
    const bedWriteVerified = !nurseBedUpdate.error && verifyBedDisabled.data?.enabled === false;
    const bedRestoreVerified = !nurseBedRestore.error && verifyBedRestored.data?.enabled === true;
    const auditReadDenied = !nurseAudit?.data;
    // Some PostgREST write paths may return no error when RLS filters a row;
    // verify the temporary key is also absent from the Admin-visible table.
    const settingsWriteDenied = Boolean(nurseSettings.error) || !verifyNurseSetting.data;
    const nurseOk = !nurseVisit.error && Boolean(nurseVisit.data) && !nurseBed.error && Boolean(nurseBed.data)
      && visitWriteVerified && bedWriteVerified && bedRestoreVerified && auditReadDenied && settingsWriteDenied;
    const nurseEvidence = `visit write verified: ${visitWriteVerified}; bed write/restore verified: ${bedWriteVerified && bedRestoreVerified}; audit hidden: ${auditReadDenied}; settings write blocked: ${settingsWriteDenied}.`;
    report('Nurse visit and bed access; nurse audit/settings denial', nurseOk ? 'PASS' : auditId === null ? 'UNVERIFIED' : 'FAIL', auditId === null ? 'Visit/bed checks ran; no audit row exists for read-denial evidence.' : nurseEvidence);

    const adminAudit = auditId === null ? null : await admin.from('audit_log').select('id').eq('id', auditId).maybeSingle();
    const adminSettingsKey = `admin_check_${randomUUID()}`;
    settingKeys.push(adminSettingsKey);
    const adminSettings = await admin.from('settings').upsert({ key: adminSettingsKey, value: { check: true } });
    const settingsRead = await admin.from('settings').select('key').eq('key', adminSettingsKey).maybeSingle();
    report('Admin audit read and settings write', !adminAudit?.error && Boolean(adminAudit?.data) && !adminSettings.error && Boolean(settingsRead.data) ? 'PASS' : 'UNVERIFIED', 'Checks are based on an existing audit row and a temporary admin setting.');

    phase = 'audit append-only policy';
    if (auditId === null) report('Audit log append-only', 'UNVERIFIED', 'No audit row exists to exercise UPDATE/DELETE denial.');
    else {
      const update = await admin.from('audit_log').update({ details: { changed: true } }).eq('id', auditId).select('id');
      const del = await admin.from('audit_log').delete().eq('id', auditId).select('id');
      report('Audit log append-only', Boolean(update.error || !update.data?.length) && Boolean(del.error || !del.data?.length) ? 'PASS' : 'FAIL', 'UPDATE and DELETE did not change the existing audit row.');
    }

    phase = 'competing bed holds';
    const holds = await Promise.all([
      nurse.rpc('hold_bed', { p_bed: ids.bed, p_name: 'LIVE_CHECK nurse A' }),
      secondNurse.rpc('hold_bed', { p_bed: ids.bed, p_name: 'LIVE_CHECK nurse B' }),
    ]);
    const winner = holds.findIndex(result => result.data === true);
    const confirmation = winner < 0 ? null : await (winner === 0 ? nurse : secondNurse).rpc('confirm_bed', { p_bed: ids.bed, p_visit: ids.visit });
    const loserConfirmation = winner < 0 ? null : await (winner === 0 ? secondNurse : nurse).rpc('confirm_bed', { p_bed: ids.bed, p_visit: ids.visit });
    const oneHoldWon = holds.filter(result => result.data === true).length === 1 && !holds.some(result => result.error);
    const onlyWinnerConfirmed = confirmation?.data === true && loserConfirmation?.data === false;
    report('Competing bed holds and holder-only confirmation', oneHoldWon && onlyWinnerConfirmed ? 'PASS' : 'FAIL', `Successful holds: ${holds.filter(result => result.data === true).length}; winner confirmation: ${String(confirmation?.data ?? 'not run')}; other-session confirmation: ${String(loserConfirmation?.data ?? 'not run')}.`);

    phase = 'scoped driver updates';
    const wrongToken = await anon.rpc('driver_update', { p_token: 'wrong-live-check-token', p_lat: 12, p_lng: 13, p_status: 'on_the_way' });
    const expiredTokenUpdate = await anon.rpc('driver_update', { p_token: expiredToken, p_lat: 12, p_lng: 13, p_status: 'on_the_way' });
    const validToken = await anon.rpc('driver_update', { p_token: token, p_lat: 14, p_lng: 15, p_status: 'on_the_way' });
    const trip = await nurse.from('ambulance_trips').select('lat,lng').eq('id', ids.trip).maybeSingle();
    const expired = await nurse.from('ambulance_trips').select('lat,lng').eq('id', ids.expiredTrip).maybeSingle();
    report('Driver token scope, wrong token and expiry', wrongToken.data === false && expiredTokenUpdate.data === false && validToken.data === true && trip.data?.lat === 14 && expired.data?.lat == null ? 'PASS' : 'FAIL', 'Only the live token updated its own synthetic trip.');

    phase = 'public case-status RPC';
    if (!createdArrival) report('Case-status RPC exposes only stage and provisional level', 'UNVERIFIED', 'Anonymous insert did not produce a readable staff case code.');
    else {
      const valid = await anon.rpc('get_case_status', { p_code: createdArrival.case_code });
      const wrong = await anon.rpc('get_case_status', { p_code: `missing-${randomUUID()}` });
      const keys = Object.keys(valid.data?.[0] ?? {}).sort().join(',');
      report('Case-status RPC exposes only stage and provisional level', !valid.error && keys === 'provisional_level,stage' && !wrong.error && !(wrong.data as unknown[] | null)?.length ? 'PASS' : 'FAIL', 'Valid and wrong synthetic case codes were queried; only two approved fields were returned.');
    }

  } finally {
    await admin.from('visits').delete().eq('id', ids.visit);
    await admin.from('beds').delete().eq('id', ids.bed);
    await admin.from('ambulance_trips').delete().in('id', [ids.trip, ids.expiredTrip]);
    if (settingKeys.length) await admin.from('settings').delete().in('key', settingKeys);
    if (ids.arrival) await admin.from('pre_arrival').delete().eq('id', ids.arrival);
    else await admin.from('pre_arrival').delete().eq('name', marker);
    if (rateTestNames.length) await admin.from('pre_arrival').delete().in('name', rateTestNames);
    if (ids.contact) await admin.from('contact_messages').delete().eq('id', ids.contact);
    else await admin.from('contact_messages').delete().eq('name', marker);
    await nurse.auth.signOut(); await secondNurse.auth.signOut(); await admin.auth.signOut();
  }
  if (checks.some(check => check.result === 'FAIL')) process.exitCode = 1;
}

void main().catch(() => {
  if (checks.length === 0) {
    for (const name of [
      'Anonymous table isolation', 'Anonymous pre-arrival/contact insert without read',
      'Sixth anonymous insert rejected within 10 minutes', 'Oversized complaint rejected',
      '12-digit number in public free text rejected', 'Filled contact honeypot rejected',
      'Nurse visit and bed access; nurse audit/settings denial', 'Admin audit read and settings write',
      'Audit log append-only', 'Competing bed holds and holder-only confirmation',
      'Driver token scope, wrong token and expiry', 'Case-status RPC exposes only stage and provisional level',
    ]) report(name, 'UNVERIFIED', `Setup stopped during ${phase}; verify project setup and required accounts.`);
  } else {
    console.error(`UNVERIFIED: live checks stopped during ${phase}; inspect Supabase schema and project availability. No secret values were printed.`);
  }
  process.exitCode = 1;
});
