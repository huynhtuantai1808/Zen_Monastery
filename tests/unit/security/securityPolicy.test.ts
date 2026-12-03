import { describe, it, expect } from 'vitest';
import {
  sanitizeSecurityConfig,
  normalizeRequestPath,
  inspectHttpRequestTarget,
  isAllowedWsOrigin,
} from '../../../server/src/domain/securityPolicy';

describe('securityPolicy domain & strict validation (T004, T007)', () => {
  it('sanitizes and clamps SecurityShieldConfig fields strictly within safe bounds', () => {
    const defaults = sanitizeSecurityConfig();
    expect(defaults.enabled).toBe(true);
    expect(defaults.maxUrlLength).toBe(512);
    expect(defaults.windowMs).toBe(10_000);
    expect(defaults.assetLimitPerWindow).toBe(180);
    expect(defaults.pageLimitPerWindow).toBe(60);
    expect(defaults.healthLimitPerWindow).toBe(30);
    expect(defaults.wsUpgradeLimitPerWindow).toBe(20);
    expect(defaults.maxConcurrentWsPerIp).toBe(8);
    expect(defaults.strikeWindowMs).toBe(60_000);
    expect(defaults.banStrikeThreshold).toBe(5);
    expect(defaults.baseBanMs).toBe(60_000);
    expect(defaults.maxBanMs).toBe(900_000);
    expect(defaults.maxTrackedIps).toBe(10_000);
    expect(defaults.logCoalesceWindowMs).toBe(5_000);

    const clamped = sanitizeSecurityConfig({
      enabled: 'nope',
      maxUrlLength: 999999,
      windowMs: -100,
      assetLimitPerWindow: Number.NaN,
      pageLimitPerWindow: 2,
      healthLimitPerWindow: 9999,
      wsUpgradeLimitPerWindow: 0,
      maxConcurrentWsPerIp: 500,
      strikeWindowMs: 100,
      banStrikeThreshold: 1,
      baseBanMs: 500,
      maxBanMs: 100, // lower than clamped baseBanMs -> raised >= baseBanMs
      maxTrackedIps: 10,
      logCoalesceWindowMs: 999999,
    });
    expect(clamped.enabled).toBe(true);
    expect(clamped.maxUrlLength).toBe(4096);
    expect(clamped.windowMs).toBe(1_000);
    expect(clamped.assetLimitPerWindow).toBe(180);
    expect(clamped.pageLimitPerWindow).toBe(10);
    expect(clamped.healthLimitPerWindow).toBe(600);
    expect(clamped.wsUpgradeLimitPerWindow).toBe(3);
    expect(clamped.maxConcurrentWsPerIp).toBe(100);
    expect(clamped.strikeWindowMs).toBe(5_000);
    expect(clamped.banStrikeThreshold).toBe(2);
    expect(clamped.baseBanMs).toBe(5_000);
    expect(clamped.maxBanMs).toBeGreaterThanOrEqual(clamped.baseBanMs);
    expect(clamped.maxTrackedIps).toBe(100);
    expect(clamped.logCoalesceWindowMs).toBe(60_000);
  });

  it('normalizes double slashes and multi-pass encodings while rejecting null bytes & malformed %', () => {
    expect(normalizeRequestPath('//core/scripts/kcfinder/upload.php?foo=1')).toEqual({
      ok: true,
      path: '/core/scripts/kcfinder/upload.php',
      rawQuery: 'foo=1',
    });
    expect(normalizeRequestPath('/%2e%2e/etc/passwd')).toEqual({
      ok: true,
      path: '/../etc/passwd',
      rawQuery: '',
    });
    expect(normalizeRequestPath('/bad%ZZpath')).toEqual({
      ok: false,
      reason: 'MALFORMED_ENCODING',
    });
    expect(normalizeRequestPath('/bad\0null')).toEqual({
      ok: false,
      reason: 'NULL_BYTE',
    });
  });

  it('blocks live log probes, case variants, hidden dotfiles, traversal, and bad methods (SC-001)', () => {
    const blockedSamples = [
      '//core/scripts/wysiwyg/kcfinder/upload.php',
      '//ckeditor/plugins/kcfinder/upload.php',
      '//assets/plugins/filemanager/dialog.php',
      '//assets/tinymce/plugins/filemanager/dialog.php',
      '//admin/responsive_filemanager/filemanager/dialog.php',
      '//arquivos/javascript/responsive_filemanager/filemanager/dialog.php',
      '/wp-login.php',
      '/Admin/FileManager/Dialog.PHP',
      '/.env',
      '/.git/config',
      '/.htaccess',
      '/backup.sql',
      '/config.bak',
      '/../etc/passwd',
      '/%252e%252e/secret',
      '/admin/phpmyadmin/index.php',
    ];

    for (const url of blockedSamples) {
      const res = inspectHttpRequestTarget('GET', url);
      expect(res.allowed, `Expected probe "${url}" to be blocked`).toBe(false);
      expect(res.isSpaEligible).toBe(false);
      expect(res.strikeWeight).toBeGreaterThanOrEqual(2);
    }

    // Disallowed HTTP methods (app serves no file upload or write endpoints)
    const postRes = inspectHttpRequestTarget('POST', '/');
    expect(postRes.allowed).toBe(false);
    expect(postRes.statusCode).toBe(405);
    expect(postRes.violation).toBe('BAD_METHOD');

    // Oversized URL rejection
    const longRes = inspectHttpRequestTarget('GET', '/' + 'a'.repeat(600), 512);
    expect(longRes.allowed).toBe(false);
    expect(longRes.statusCode).toBe(414);

    // SQLi / XSS query probes blocked cleanly
    const xssRes = inspectHttpRequestTarget('GET', '/?q=%3Cscript%3Ealert(1)%3C/script%3E');
    expect(xssRes.allowed).toBe(false);
    expect(xssRes.statusCode).toBe(403);
  });

  it('allows legitimate SPA routes, health endpoint, WS path, and game static assets', () => {
    const root = inspectHttpRequestTarget('GET', '/');
    expect(root.allowed).toBe(true);
    expect(root.bucket).toBe('PAGE');
    expect(root.isSpaEligible).toBe(true);

    const spaRoute = inspectHttpRequestTarget('GET', '/sanctuary/meditate');
    expect(spaRoute.allowed).toBe(true);
    expect(spaRoute.isSpaEligible).toBe(true);

    const asset = inspectHttpRequestTarget('GET', '/assets/index-ClUyBAmH.js?v=1');
    expect(asset.allowed).toBe(true);
    expect(asset.bucket).toBe('ASSET');
    expect(asset.isSpaEligible).toBe(false);

    const modelAsset = inspectHttpRequestTarget('GET', '/models/maple_tree/scene.gltf');
    expect(modelAsset.allowed).toBe(true);
    expect(modelAsset.bucket).toBe('ASSET');

    const health = inspectHttpRequestTarget('HEAD', '/health');
    expect(health.allowed).toBe(true);
    expect(health.bucket).toBe('HEALTH');
    expect(health.isSpaEligible).toBe(false);

    const ws = inspectHttpRequestTarget('GET', '/ws-community');
    expect(ws.allowed).toBe(true);
    expect(ws.bucket).toBe('WS_UPGRADE');
    expect(ws.isSpaEligible).toBe(false);
  });

  it('validates WebSocket Origin header strictly when allowlist is configured', () => {
    const emptyAllowlist = new Set<string>();
    expect(isAllowedWsOrigin('https://example.com', 'example.com', emptyAllowlist)).toBe(true);
    expect(isAllowedWsOrigin('https://evil.com', 'example.com', emptyAllowlist)).toBe(false);
    expect(isAllowedWsOrigin(undefined, 'example.com', emptyAllowlist)).toBe(true);

    const configured = new Set<string>(['https://tinhtamsontu.vn', 'http://localhost:5173']);
    expect(isAllowedWsOrigin('https://tinhtamsontu.vn', 'tinhtamsontu.vn', configured)).toBe(true);
    expect(isAllowedWsOrigin('https://evil.com', 'tinhtamsontu.vn', configured)).toBe(false);
    expect(isAllowedWsOrigin(undefined, 'tinhtamsontu.vn', configured)).toBe(false);
  });
});
