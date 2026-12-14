import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

const DIST_DIR = 'dist';
const TEXT_EXTENSIONS = new Set(['.js', '.html', '.css', '.json', '.map', '.svg', '.txt', '.xml', '.webmanifest']);
// Values are inherited through process.env; this checker never opens env files.
const configuredSecrets = Object.entries(process.env)
  .filter(([name, value]) => /password|passwd|service[_-]?role|sb[_-]?secret|gemini.*key/i.test(name) && Boolean(value?.trim()))
  .map(([name, value]) => ({ label: name, value: value.trim() }));
const forbiddenMarkers = [
  { label: 'service role marker', pattern: /service[_-]?role/i },
  // The Supabase SDK contains the literal prefix in its own key parser; catch only a key-like value.
  { label: 'Supabase secret marker', pattern: /sb_secret_[A-Za-z0-9_-]{8,}/i },
  { label: 'Gemini marker', pattern: /GEMINI/ },
  { label: 'demo mode marker', pattern: /Demo mode/i },
  { label: 'enabled production demo mode', pattern: /VITE_DEMO_MODE\s*=\s*true/i },
  { label: 'demo mode environment flag', pattern: /VITE_DEMO_MODE.{0,20}true/i },
  { label: 'preview authentication marker', pattern: /previewAuthPlugin/i },
  { label: 'any-password marker', pattern: /any password/i },
  { label: 'hard-coded password literal', pattern: /(?:password|passwd|pwd)\s*[:=]\s*["']([^"']{8,})["']/i },
];

function walk(dir) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const file = join(dir, entry);
    if (statSync(file).isDirectory()) found.push(...walk(file));
    else if (TEXT_EXTENSIONS.has(extname(file).toLowerCase())) found.push(file);
  }
  return found;
}

let failures = 0;
if (String(process.env.VITE_DEMO_MODE ?? '').trim().toLowerCase() === 'true') {
  console.error('FAIL: VITE_DEMO_MODE must be disabled for a production build.');
  failures++;
}
try {
  for (const file of walk(DIST_DIR)) {
    const content = readFileSync(file, 'utf8');
    for (const marker of forbiddenMarkers) {
      if (marker.pattern.test(content)) {
        console.error(`FAIL: ${marker.label} found in ${file}`);
        failures++;
      }
    }
    for (const secret of configuredSecrets) {
      if (content.includes(secret.value)) {
        console.error(`FAIL: configured secret ${secret.label} found in ${file}`);
        failures++;
      }
    }
  }
} catch (error) {
  console.error(`FAIL: could not scan ${DIST_DIR}/: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

if (failures) {
  console.error(`\nBuild check FAILED: ${failures} forbidden marker(s) found in dist/`);
  process.exit(1);
}
console.log('Build check PASSED: no configured secrets or forbidden markers in dist/.');
