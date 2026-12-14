import { readFile, writeFile } from 'node:fs/promises';

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; }
    else if (char === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += char;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  const [headers, ...values] = rows;
  return values.filter(value => value.length === headers.length).map(value => Object.fromEntries(headers.map((header, index) => [header, value[index]])));
}

const [intake, predictions] = await Promise.all([
  readFile('../../data/intake_test.csv', 'utf8'),
  readFile('../../submission/H1_predictions.csv', 'utf8'),
]);
const predictedById = new Map(parseCsv(predictions).map(row => [row.visit_id, row]));
const replay = parseCsv(intake).map(row => {
  const prediction = predictedById.get(row.visit_id);
  if (!prediction) throw new Error(`Missing submission prediction for ${row.visit_id}`);
  return {
    visit_id: row.visit_id,
    age_years: row.age_years,
    age_months: row.age_months,
    sex: row.sex,
    pregnant: row.pregnant,
    chief_complaint: row.chief_complaint,
    known_conditions: row.known_conditions,
    current_medications: row.current_medications,
    vitals: {
      sbp: row.bp_systolic,
      dbp: row.bp_diastolic,
      hr: row.pulse_bpm,
      tempC: row.temp_c,
      spo2: row.spo2_pct,
    },
    python: {
      triage_level: prediction.triage_level,
      department: prediction.department,
      red_flags: prediction.red_flags ? prediction.red_flags.split('|').filter(Boolean) : [],
      confidence: Number(prediction.confidence),
    },
  };
});
if (replay.length !== 8872 || predictedById.size !== replay.length) {
  throw new Error(`Expected 8,872 unique test rows and predictions, got ${replay.length}/${predictedById.size}`);
}
await writeFile('public/h1-replay.json', JSON.stringify(replay));
console.log(`Wrote ${replay.length} synthetic H1 replay rows to public/h1-replay.json`);
