/**
 * scripts/optimize-images.mjs
 *
 * Converts every JPEG/PNG in public/images/real/ into a WebP copy
 * alongside the original, targeting a maximum of 200 KB per image.
 * Originals are never deleted or overwritten.
 *
 * Usage:
 *   npm run images:optimize
 *
 * Or directly:
 *   node scripts/optimize-images.mjs
 *   node scripts/optimize-images.mjs --quality=75   (override default quality)
 *
 * Requires:  sharp   (install once: npm install --save-dev sharp)
 *
 * Output:
 *   public/images/real/<name>.webp   (alongside the original JPEG/PNG)
 *
 * The manifest.json already has a "webp" field pointing to these paths.
 * <HospitalImage> serves WebP via <picture><source type="image/webp">.
 */

import { readdir, stat, writeFile } from 'node:fs/promises';
import { join, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// ── Argument parsing ───────────────────────────────────────────────────────
const { values: args } = parseArgs({
  options: {
    quality: { type: 'string', default: '80' },
    'max-kb': { type: 'string', default: '200' },
    dir: { type: 'string', default: '' },
  },
  strict: false,
});

const QUALITY_DEFAULT = Number(args.quality) || 80;
const MAX_KB = Number(args['max-kb']) || 200;
const MAX_BYTES = MAX_KB * 1024;

// ── Paths ──────────────────────────────────────────────────────────────────
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(__dirname, '..');
const IMAGE_DIR = args.dir ? join(ROOT, args.dir) : join(ROOT, 'public', 'images', 'real');

// ── Dynamic sharp import (avoids hard failure if not installed) ────────────
let sharp;
try {
  ({ default: sharp } = await import('sharp'));
} catch {
  console.error(
    '\n❌  "sharp" is not installed.\n' +
    '   Run:  npm install --save-dev sharp\n' +
    '   Then: npm run images:optimize\n',
  );
  process.exit(1);
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Format bytes as human-readable string */
function fmt(bytes) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
}

/**
 * Convert a single file to WebP.
 * Automatically reduces quality in steps if the output exceeds MAX_BYTES.
 */
async function convertToWebP(srcPath, destPath) {
  const srcStat = await stat(srcPath);
  let quality = QUALITY_DEFAULT;
  let buffer;
  let attempts = 0;

  do {
    buffer = await sharp(srcPath)
      .webp({ quality, effort: 4 })
      .toBuffer();

    if (buffer.length <= MAX_BYTES || quality <= 40) break;
    quality -= 5;
    attempts++;
  } while (attempts < 12);

  await writeFile(destPath, buffer);

  const saved = srcStat.size - buffer.length;
  const pct = Math.round((saved / srcStat.size) * 100);
  const sign = saved >= 0 ? '-' : '+';

  return {
    srcPath,
    destPath,
    srcSize: srcStat.size,
    destSize: buffer.length,
    quality,
    summary: `${fmt(srcStat.size)} → ${fmt(buffer.length)}  (${sign}${Math.abs(pct)}%, q=${quality})`,
  };
}

// ── Main ───────────────────────────────────────────────────────────────────

async function run() {
  let files;
  try {
    files = await readdir(IMAGE_DIR);
  } catch {
    console.error(`\n❌  Directory not found: ${IMAGE_DIR}`);
    console.error('   Place your photos in public/images/real/ first.\n');
    process.exit(1);
  }

  const sources = files.filter(f => /\.(jpe?g|png)$/i.test(f));

  if (sources.length === 0) {
    console.log(
      `\n⚠️  No JPEG/PNG files found in ${IMAGE_DIR}\n` +
      '   Drop your hospital photos there, then re-run this script.\n',
    );
    return;
  }

  console.log(`\n🏥  Government Hospital — image optimiser`);
  console.log(`   Source dir : ${IMAGE_DIR}`);
  console.log(`   Target     : WebP ≤ ${MAX_KB} KB  (default quality ${QUALITY_DEFAULT})\n`);

  let converted = 0;
  let skipped = 0;

  for (const file of sources) {
    const ext = extname(file);
    const name = basename(file, ext);
    const srcPath = join(IMAGE_DIR, file);
    const destPath = join(IMAGE_DIR, `${name}.webp`);

    // Skip if WebP already exists and is newer than source
    try {
      const [srcStat, destStat] = await Promise.all([stat(srcPath), stat(destPath)]);
      if (destStat.mtimeMs >= srcStat.mtimeMs) {
        console.log(`  ⏩ skip   ${file}  (WebP up to date)`);
        skipped++;
        continue;
      }
    } catch { /* destPath doesn't exist yet — convert */ }

    try {
      const result = await convertToWebP(srcPath, destPath);
      const tooLarge = result.destSize > MAX_BYTES;
      const icon = tooLarge ? '⚠️ ' : '✅ ';
      console.log(`  ${icon}${file.padEnd(32)} ${result.summary}`);
      if (tooLarge) {
        console.log(`      ↳ still ${fmt(result.destSize)} — reduce image dimensions or use --quality=50`);
      }
      converted++;
    } catch (err) {
      console.error(`  ❌ ${file}: ${err.message}`);
    }
  }

  console.log(`\n  Done.  ${converted} converted, ${skipped} skipped.\n`);
}

run().catch(err => {
  console.error('\nFatal:', err.message);
  process.exit(1);
});
