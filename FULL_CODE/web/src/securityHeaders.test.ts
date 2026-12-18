import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
const backend = readFileSync(new URL('../../backend/app/main.py', import.meta.url), 'utf8');

describe('local-only application wiring', () => {
  it('does not load environment files and proxies API calls to loopback', () => {
    expect(viteConfig).toContain('envDir: false');
    expect(viteConfig).toContain("proxy: { '/api': 'http://127.0.0.1:8000' }");
  });
  it('stores application records in the local SQLite database', () => {
    expect(backend).toContain('local SQLite');
    expect(backend).toContain('sqlite:///');
    expect(backend).not.toContain('VITE_');
  });
});
