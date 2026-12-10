/**
 * scripts/check-build.mjs — W1.7 build content check.
 * Fails if banned strings appear in the production build output.
 * Run after: npm run build
 *
 * Usage: node scripts/check-build.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const DIST_DIR = 'dist';
const BANNED   = ['Demo mode', 'any password', 'RoleSwitcher', 'switchRole'];

function walk(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) results.push(...walk(full));
    else if (['.js', '.html'].includes(extname(full))) results.push(full);
  }
  return results;
}

let failures = 0;
for (const file of walk(DIST_DIR)) {
  const content = readFileSync(file, 'utf8');
  for (const banned of BANNED) {
    if (content.includes(banned)) {
      console.error(`FAIL: "${banned}" found in ${file}`);
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\nBuild check FAILED: ${failures} banned string(s) found in dist/`);
  process.exit(1);
} else {
  console.log('Build check PASSED: no banned strings in dist/');
}
