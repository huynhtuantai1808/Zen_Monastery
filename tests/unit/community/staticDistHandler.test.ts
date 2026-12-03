import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import {
  getMimeType,
  resolveSafeDistPath,
  serveDistStaticFile,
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

  it('rejects PHP/probe paths and unknown file extensions instead of returning SPA 200 fallback (T007, FR-001)', async () => {
    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'zen-dist-'));
    try {
      fs.writeFileSync(path.join(tmpDist, 'index.html'), '<html><body>Zen</body></html>');

      const makeMockRes = () => {
        let status = 0;
        let resolveDone!: () => void;
        const done = new Promise<void>((r) => {
          resolveDone = r;
        });
        const headers: Record<string, string> = {};
        const mockRes = {
          writeHead(code: number, h?: Record<string, string>) {
            status = code;
            if (h) Object.assign(headers, h);
            return this;
          },
          end() {
            resolveDone();
            return this;
          },
          on() {
            return this;
          },
          once() {
            return this;
          },
          emit() {
            return false;
          },
          write() {
            return true;
          },
        } as unknown as ServerResponse;
        return { mockRes, getStatus: () => status, done };
      };

      // Probe path returns 403 immediately, never 200 index.html
      const probe = makeMockRes();
      const handledProbe = serveDistStaticFile(
        tmpDist,
        '//core/scripts/wysiwyg/kcfinder/upload.php',
        probe.mockRes
      );
      expect(handledProbe).toBe(true);
      expect(probe.getStatus()).toBe(403);

      // Unknown extension (.xml, .txt, .json) must return false (404), NOT 200 fallback
      const unknownExt = makeMockRes();
      const handledUnknownExt = serveDistStaticFile(tmpDist, '/sitemap.xml', unknownExt.mockRes);
      expect(handledUnknownExt).toBe(false);

      // Clean extensionless SPA route falls back cleanly to index.html
      const cleanSpa = makeMockRes();
      const handledSpa = serveDistStaticFile(tmpDist, '/sanctuary', cleanSpa.mockRes);
      expect(handledSpa).toBe(true);
      expect(cleanSpa.getStatus()).toBe(200);
      await cleanSpa.done;
    } finally {
      fs.rmSync(tmpDist, { recursive: true, force: true });
    }
  });
});
