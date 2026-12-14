import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the local environment.');

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const wardNames = ['DEMO Resuscitation', 'DEMO Emergency', 'DEMO HDU', 'DEMO General', 'DEMO Observation'];
const careLevels = ['resuscitation', 'emergency', 'hdu', 'general', 'observation'] as const;
const beds = wardNames.flatMap((ward, wardIndex) => Array.from({ length: 8 }, (_, index) => ({
  ward, row_label: String.fromCharCode(65 + Math.floor(index / 4)), label: `DEMO-${wardIndex + 1}-${String(index + 1).padStart(2, '0')}`,
  care_level: careLevels[wardIndex], equipment: wardIndex === 0 ? ['oxygen', 'monitor'] : [], enabled: true, status: 'free',
})));

const visitExamples = [
  ['DEMO Patient 01', 62, 'M', 1, 'Severe breathing difficulty; needs immediate assessment', 'waiting'],
  ['DEMO Patient 02', 44, 'F', 2, 'DEMO chest pressure and sweating', 'called'],
  ['DEMO Patient 03', 7, 'M', 2, 'DEMO fever and fast breathing', 'waiting'],
  ['DEMO Patient 04', 29, 'F', 3, 'DEMO ankle injury after a fall', 'with_doctor'],
  ['DEMO Patient 05', 51, 'M', 3, 'DEMO fever and poor oral intake', 'waiting'],
  ['DEMO Patient 06', 33, 'F', 4, 'DEMO sore throat since yesterday', 'on_the_way'],
  ['DEMO Patient 07', 18, 'M', 4, 'DEMO headache without danger signs', 'waiting'],
  ['DEMO Patient 08', 70, 'F', 4, 'DEMO medication follow-up', 'completed'],
  ['DEMO Patient 09', 3, 'M', 3, 'DEMO vomiting with reduced intake', 'waiting'],
  ['DEMO Patient 10', 26, 'F', 5, 'DEMO mild skin irritation', 'left'],
  ['DEMO Patient 11', 39, 'M', 4, 'DEMO cough and cold', 'waiting'],
  ['DEMO Patient 12', 47, 'F', 2, 'DEMO dizziness and low oxygen reading', 'on_the_way'],
  ['DEMO Patient 13', 56, 'M', 3, 'DEMO knee pain after exercise', 'waiting'],
  ['DEMO Patient 14', 22, 'F', 'ABSTAIN', 'DEMO uninformative complaint; nurse assessment required', 'waiting'],
] as const;

const base = Date.now();
const visits = visitExamples.map(([display_name, age_years, sex, level, complaint, stage], index) => ({
  display_name, age_years, sex, level, complaint, stage, department: level === 1 || level === 2 ? 'Emergency/Casualty' : 'General Medicine',
  tags: [], red_flags: [], rule_ids: [], reasons: [{ source: 'DEMO seed', message: 'Synthetic demonstration record.' }],
  vitals: { demo: true }, provisional: false, created_at: new Date(base - (14 - index) * 4 * 60_000).toISOString(),
  stage_changed_at: new Date(base - (13 - index) * 2 * 60_000).toISOString(),
}));

const { error: bedError } = await supabase.from('beds').upsert(beds, { onConflict: 'ward,label' });
if (bedError) throw new Error(`Could not seed DEMO beds: ${bedError.message}`);
const { error: visitError } = await supabase.from('visits').insert(visits);
if (visitError) throw new Error(`Could not seed DEMO visits: ${visitError.message}`);
await supabase.from('audit_log').insert({ actor_name: 'local demo seed', action: 'demo_data_loaded', target: 'demo-seed', details: { beds: beds.length, visits: visits.length } });
console.log(`Created ${beds.length} DEMO beds and ${visits.length} DEMO visits.`);
