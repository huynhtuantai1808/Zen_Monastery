import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createHttpSecurityShield,
  loadSecurityConfigFromEnv,
} from '../../../server/src/infrastructure/httpSecurityMiddleware';
import { serveDistStaticFile } from '../../../server/src/infrastructure/staticDistHandler';

function makeMockReq(
  method: string,
  url: string,
  headers: Record<string, string> = {},
  remoteAddress = '127.0.0.1'
): IncomingMessage {
  return {
    method,
    url,
    headers,
    socket: { remoteAddress },
  } as unknown as IncomingMessage;
}

function makeMockRes() {
  let statusCode = 0;
  const headers: Record<string, string> = {};
  const chunks: string[] = [];
  let resolveDone!: () => void;
  const done = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });

  const res = {
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = String(v);
    },
    removeHeader(k: string) {
      delete headers[k.toLowerCase()];
    },
    writeHead(code: number, extra?: Record<string, string>) {
      statusCode = code;
      if (extra) {
        for (const [k, v] of Object.entries(extra)) {
          headers[k.toLowerCase()] = String(v);
        }
      }
      return this;
    },
    write(chunk: Buffer | string) {
      chunks.push(typeof chunk === 'string' ? chunk : chunk.toString('utf8'));
      return true;
    },
    end(chunk?: Buffer | string) {
      if (chunk) {
        chunks.push(typeof chunk === 'string' ? chunk : chunk.toString('utf8'));
      }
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
  } as unknown as ServerResponse;

  return {
    res,
    getStatus: () => statusCode,
    headers,
    getBody: () => chunks.join(''),
    done,
  };
}

function makeMockDuplex() {
  const written: string[] = [];
  let destroyed = false;
  const socket = {
    write(data: string) {
      written.push(data);
      return true;
    },
    destroy() {
      destroyed = true;
    },
  } as unknown as Duplex;
  return { socket, written, isDestroyed: () => destroyed };
}

describe('HTTP & WebSocket Request Security Shield Integration (T020, SC-001..SC-005)', () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()!();
    }
  });

  it('recovers deterministically when env config contains malformed values (FR-010, SC-005)', () => {
    const cfg = loadSecurityConfigFromEnv({
      SECURITY_SHIELD_ENABLED: 'bogus',
      TRUST_PROXY: 'loopback',
      TRUSTED_PROXY_IPS: 'invalid-ip, 10.1.2.3',
      SECURITY_ALLOWLIST_IPS: 'bad!!, 192.168.1.5',
      WS_ALLOWED_ORIGINS: 'https://tinhtamsontu.vn/',
      SECURITY_PAGE_LIMIT: 'NaN',
      SECURITY_BAN_THRESHOLD: '-5',
    });
    expect(cfg.enabled).toBe(true);
    expect(cfg.trustLoopbackProxy).toBe(true);
    expect(cfg.trustedProxyIps.has('10.1.2.3')).toBe(true);
    expect(cfg.allowlistIps.has('192.168.1.5')).toBe(true);
    expect(cfg.allowedWsOrigins.has('https://tinhtamsontu.vn')).toBe(true);
    expect(cfg.pageLimitPerWindow).toBe(60);
    expect(cfg.banStrikeThreshold).toBe(5);
  });

  it('blocks live log probes with 403/405, auto-bans attacker IP cleanly, keeps player 2 at 200, and coalesces logs (SC-001..SC-004)', async () => {
    const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'zen-shield-'));
    fs.writeFileSync(path.join(tmpDist, 'index.html'), '<!doctype html><html><body>Zen</body></html>');

    const logs: string[] = [];
    const config = loadSecurityConfigFromEnv({
      TRUST_PROXY: 'loopback',
      SECURITY_BAN_THRESHOLD: '4',
      SECURITY_LOG_COALESCE_MS: '500',
    });
    const shield = createHttpSecurityShield(
      config as unknown as Record<string, unknown>,
      (line) => logs.push(line)
    );
    cleanups.push(() => {
      shield.close();
      fs.rmSync(tmpDist, { recursive: true, force: true });
    });

    const probePaths = [
      '//core/scripts/wysiwyg/kcfinder/upload.php',
      '//assets/plugins/filemanager/dialog.php',
      '//admin/responsive_filemanager/filemanager/dialog.php',
      '/.env',
      '/.git/config',
    ];

    const dispatch = (method: string, url: string, headers: Record<string, string>, nowMs: number) => {
      const req = makeMockReq(method, url, headers, '127.0.0.1');
      const mock = makeMockRes();
      const guard = shield.handleHttpRequest(req, mock.res, nowMs);
      if (guard.allowed) {
        serveDistStaticFile(tmpDist, req.url ?? '/', mock.res);
      }
      return mock;
    };

    // Send 20 scanner requests via proxied Attacker IP
    for (let i = 0; i < 20; i++) {
      const target = probePaths[i % probePaths.length];
      const m = dispatch('GET', target, { 'x-forwarded-for': '203.0.113.50' }, 1000 + i);
      expect(m.getStatus()).toBe(403);
      expect(m.headers['x-content-type-options']).toBe('nosniff');
      expect(m.headers['x-frame-options']).toBe('DENY');
      expect(m.headers['permissions-policy']).toContain('microphone=(self)');
    }

    // Subsequent GET / from banned Attacker IP is cut off at edge (403 + Retry-After)
    const bannedRoot = dispatch('GET', '/', { 'x-forwarded-for': '203.0.113.50' }, 2000);
    expect(bannedRoot.getStatus()).toBe(403);
    expect(Number(bannedRoot.headers['retry-after'])).toBeGreaterThan(0);

    // Legitimate player from another IP receives 200 OK + HTML + security headers
    const legit = dispatch('GET', '/', { 'x-forwarded-for': '198.51.100.77' }, 2000);
    expect(legit.getStatus()).toBe(200);
    await legit.done;
    expect(legit.getBody()).toContain('Zen');

    const stats = shield.getStats(2000);
    expect(stats.currentlyBannedIps).toBe(1);
    expect(stats.totalBlockedProbes).toBeGreaterThanOrEqual(2);

    // Coalesced logs condense 21 blocked events into <= 3 summary lines
    const flushedCount = shield.flushCoalescedLogs(3000, true);
    expect(flushedCount).toBeGreaterThan(0);
    expect(logs.length).toBeLessThanOrEqual(3);
  });

  it('enforces WebSocket origin validation and per-IP concurrent socket limits cleanly (FR-007)', () => {
    const config = loadSecurityConfigFromEnv({
      TRUST_PROXY: 'loopback',
      SECURITY_MAX_CONCURRENT_WS: '2',
      WS_ALLOWED_ORIGINS: 'http://127.0.0.1:5173',
    });
    const shield = createHttpSecurityShield(config as unknown as Record<string, unknown>);
    cleanups.push(() => shield.close());

    // Disallowed Origin rejected before relay join
    const badSock = makeMockDuplex();
    const badRes = shield.handleWsUpgrade(
      makeMockReq('GET', '/ws-community', {
        origin: 'https://evil-attacker.example',
        'x-forwarded-for': '198.51.100.20',
      }),
      badSock.socket,
      1000
    );
    expect(badRes.allowed).toBe(false);
    expect(badSock.isDestroyed()).toBe(true);
    expect(badSock.written.join('')).toContain('403 Forbidden');

    // Allowed Origin succeeds up to maxConcurrentWsPerIp=2, rejects 3rd until released
    const s1 = makeMockDuplex();
    const g1 = shield.handleWsUpgrade(
      makeMockReq('GET', '/ws-community', {
        origin: 'http://127.0.0.1:5173',
        'x-forwarded-for': '198.51.100.21',
      }),
      s1.socket,
      1000
    );
    expect(g1.allowed).toBe(true);

    const s2 = makeMockDuplex();
    const g2 = shield.handleWsUpgrade(
      makeMockReq('GET', '/ws-community', {
        origin: 'http://127.0.0.1:5173',
        'x-forwarded-for': '198.51.100.21',
      }),
      s2.socket,
      1000
    );
    expect(g2.allowed).toBe(true);

    const s3 = makeMockDuplex();
    const g3 = shield.handleWsUpgrade(
      makeMockReq('GET', '/ws-community', {
        origin: 'http://127.0.0.1:5173',
        'x-forwarded-for': '198.51.100.21',
      }),
      s3.socket,
      1000
    );
    expect(g3.allowed).toBe(false);
    expect(s3.isDestroyed()).toBe(true);
    expect(s3.written.join('')).toContain('429 Too Many Requests');

    // Closing one slot permits new connection cleanly
    g1.release();
    const s4 = makeMockDuplex();
    const g4 = shield.handleWsUpgrade(
      makeMockReq('GET', '/ws-community', {
        origin: 'http://127.0.0.1:5173',
        'x-forwarded-for': '198.51.100.21',
      }),
      s4.socket,
      1000
    );
    expect(g4.allowed).toBe(true);
  });
});
