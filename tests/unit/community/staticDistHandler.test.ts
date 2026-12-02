import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getMimeType,
  resolveSafeDistPath,
} from '../../../server/src/infrastructure/staticDistHandler';

describe('Static Dist Resolver & Security Guards (T049, Constitution III)', () => {
  const distDir = path.resolve('/app/dist');

  it('resolves root and SPA routes to index.html', () => {
    expect(resolveSafeDistPath(distDir, '/')).toBe(path.join(distDir, 'index.html'));
    expect(resolveSafeDistPath(distDir, '/assets/index-123.js?v=1')).toBe(
      path.join(distDir, 'assets', 'index-123.js')
    );
  });

  it('rejects directory traversal attempts outside dist directory', () => {
    expect(resolveSafeDistPath(distDir, '/../package.json')).toBeNull();
    expect(resolveSafeDistPath(distDir, '/assets/../../etc/passwd')).toBeNull();
    expect(resolveSafeDistPath(distDir, '/%2e%2e/server/src/index.ts')).toBeNull();
    expect(resolveSafeDistPath(distDir, '/bad\0null')).toBeNull();
  });

  it('returns accurate Content-Type headers for SPA assets', () => {
    expect(getMimeType('index.html')).toContain('text/html');
    expect(getMimeType('app.js')).toContain('application/javascript');
    expect(getMimeType('styles.css')).toContain('text/css');
    expect(getMimeType('icon.svg')).toContain('image/svg+xml');
  });
});
