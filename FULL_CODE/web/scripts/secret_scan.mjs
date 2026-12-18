import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Buffer } from 'node:buffer';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../../..');
const webRoot = path.resolve(scriptDir, '..');

const rules = [
  { name: 'long-jwt-looking-string', regex: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g },
  { name: 'service-role-assignment', regex: /SUPABASE_SERVICE_ROLE_KEY\s*=\s*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s;,"'\r\n]+))/g },
  { name: 'secret-key-prefix-sk', regex: /\bsk-[A-Za-z0-9_-]{20,}/g },
  { name: 'google-api-key-prefix', regex: /AIza[A-Za-z0-9_-]{30,}/g },
];

function normalize(filePath) {
  return path.relative(repoRoot, filePath).split(path.sep).join('/') || '.';
}

function addTreeFiles(directory, files) {
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return;
    throw error;
  }

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) addTreeFiles(fullPath, files);
    else if (entry.isFile()) files.add(path.resolve(fullPath));
  }
}

function trackedPaths() {
  const output = execFileSync('git', ['-C', repoRoot, 'ls-files', '-z'], { encoding: 'utf8' });
  return output.split('\0').filter(Boolean).map(file => path.resolve(repoRoot, file));
}

function scanFile(filePath, findings) {
  // Never read credential files: a tracked filename alone is enough to fail the scan.
  const basename = path.basename(filePath).toLowerCase();
  if (basename === '.env' || basename === '.env.local') {
    findings.push({ file: normalize(filePath), line: 1, rule: 'tracked-env-file' });
    return;
  }

  let stat;
  try {
    stat = lstatSync(filePath);
  } catch (error) {
    if (error?.code === 'ENOENT') return;
    throw error;
  }
  if (!stat.isFile() || stat.isSymbolicLink()) return;

  const buffer = readFileSync(filePath);
  // Secret patterns are textual; skip binary assets to avoid noisy false positives.
  if (buffer.includes(0)) return;
  const content = buffer.toString('utf8');

  for (const rule of rules) {
    rule.regex.lastIndex = 0;
    let match;
    while ((match = rule.regex.exec(content)) !== null) {
      if (rule.name === 'long-jwt-looking-string') {
        if (match[0].length <= 100 || isSupabaseAnonymousPublicKey(match[0])) continue;
      }
      const line = content.slice(0, match.index).split(/\r\n|\r|\n/).length;
      findings.push({ file: normalize(filePath), line, rule: rule.name });
      if (match[0].length === 0) rule.regex.lastIndex += 1;
    }
  }
}

// Supabase anon keys are designed to be public browser configuration. Validate
// the JWT payload instead of exempting all JWT-shaped strings in generated JS.
function isSupabaseAnonymousPublicKey(token) {
  try {
    const [header, payload, signature] = token.split('.');
    if (!header || !payload || !signature) return false;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded.iss === 'supabase' && decoded.role === 'anon';
  } catch {
    return false;
  }
}

function main() {
  const args = process.argv.slice(2);
  const scanPathIndex = args.indexOf('--scan-path');
  const files = new Set();

  if (scanPathIndex >= 0) {
    const requestedPath = args[scanPathIndex + 1];
    if (!requestedPath) throw new Error('--scan-path requires a file or directory path');
    const absolutePath = path.resolve(requestedPath);
    const stat = lstatSync(absolutePath);
    if (stat.isDirectory()) addTreeFiles(absolutePath, files);
    else files.add(absolutePath);
  } else {
    for (const trackedFile of trackedPaths()) files.add(trackedFile);
    // The web build output is untracked and ignored, so inspect it explicitly when present.
    addTreeFiles(path.join(webRoot, 'dist'), files);
    addTreeFiles(path.join(repoRoot, 'dist'), files);
  }

  const findings = [];
  for (const filePath of files) scanFile(filePath, findings);

  for (const finding of findings) {
    process.stdout.write(`${finding.file}:${finding.line} [${finding.rule}]\n`);
  }

  if (findings.length > 0) {
    process.stderr.write(`Secret scan failed: ${findings.length} finding(s). Values are intentionally redacted.\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(`Secret scan passed: scanned ${files.size} file(s); no findings.\n`);
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`Secret scan could not complete: ${error.message}\n`);
  process.exitCode = 2;
}
