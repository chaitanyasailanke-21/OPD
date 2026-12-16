import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(new URL('./secret_scan.mjs', import.meta.url));
const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('secret scanner', () => {
  it('fails on a fake secret without printing its value, then removes its temp file', () => {
    const directory = mkdtempSync(path.join(os.tmpdir(), 'opd-secret-scan-'));
    temporaryDirectories.push(directory);
    const fakeFile = path.join(directory, 'fake-key.txt');
    // Assemble the canary from fragments so the source file itself contains no full key.
    const fakeKey = ['sk', ''].join('-') + 'Q'.repeat(20);
    writeFileSync(fakeFile, `synthetic test canary: ${fakeKey}\n`, 'utf8');

    const result = spawnSync(process.execPath, [scriptPath, '--scan-path', fakeFile], {
      encoding: 'utf8',
      windowsHide: true,
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain('fake-key.txt:1 [secret-key-prefix-sk]');
    expect(`${result.stdout}${result.stderr}`).not.toContain(fakeKey);
    rmSync(fakeFile);
    expect(existsSync(fakeFile)).toBe(false);
  });
});
