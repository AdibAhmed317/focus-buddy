import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('manifest', () => {
  // Vite splits code shared with the UI into chunks that background.js imports;
  // Chrome only runs a service worker with imports when it is declared a module.
  it('declares the background service worker as a module', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf-8'));
    expect(manifest.background).toEqual({ service_worker: 'background.js', type: 'module' });
  });
});
