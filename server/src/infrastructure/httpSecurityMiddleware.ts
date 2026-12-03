import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { normalizeIpAddress, resolveClientIp } from '../domain/ipResolver';
import { SecurityLogCoalescer } from '../domain/securityLogCoalescer';
import {
  inspectHttpRequestTarget,
  isAllowedWsOrigin,
  sanitizeSecurityConfig,
  type RequestInspectionResult,
  type SecurityShieldConfig,
  type SecurityViolationCategory,
} from '../domain/securityPolicy';
import {
  ThreatTracker,
  type SecurityStatsSnapshot,
} from '../domain/threatTracker';

export interface HttpShieldHandleResult {
  readonly allowed: boolean;
  readonly clientIp: string;
  readonly inspection: RequestInspectionResult;
}

export interface WsUpgradeGuardResult {
  readonly allowed: boolean;
  readonly clientIp: string;
  readonly release: () => void;
}

const DEFAULT_CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self' ws: wss: https:",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const DEFAULT_PERMISSIONS_POLICY =
  'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)';

function parseCsvList(raw: string | undefined): string[] {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function parseOptionalIntEnv(
  env: Record<string, string | undefined>,
  key: string
): number | undefined {
  const raw = env[key];
  if (raw === undefined || raw.trim() === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    console.warn(`[SecurityShield] Invalid ${key}="${raw}"; reverting to safe default.`);
    return undefined;
  }
  return parsed;
}

export function loadSecurityConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): SecurityShieldConfig {
  const enabledRaw = env.SECURITY_SHIELD_ENABLED?.trim().toLowerCase();
  let enabled = true;
  if (enabledRaw === 'false') {
    enabled = false;
  } else if (enabledRaw && enabledRaw !== 'true') {
    console.warn(
      `[SecurityShield] Invalid SECURITY_SHIELD_ENABLED="${env.SECURITY_SHIELD_ENABLED}"; keeping enabled=true.`
    );
  }

  const trustedProxies: string[] = [];
  for (const item of parseCsvList(env.TRUSTED_PROXY_IPS)) {
    const norm = normalizeIpAddress(item);
    if (norm === '0.0.0.0' && item !== '0.0.0.0') {
      console.warn(`[SecurityShield] Ignoring invalid TRUSTED_PROXY_IPS entry "${item}".`);
    } else {
      trustedProxies.push(norm);
    }
  }

  const allowlistIps: string[] = [];
  for (const item of parseCsvList(env.SECURITY_ALLOWLIST_IPS)) {
    const norm = normalizeIpAddress(item);
    if (norm === '0.0.0.0' && item !== '0.0.0.0') {
      console.warn(`[SecurityShield] Ignoring invalid SECURITY_ALLOWLIST_IPS entry "${item}".`);
    } else {
      allowlistIps.push(norm);
    }
  }

  return sanitizeSecurityConfig({
    enabled,
    trustLoopbackProxy: env.TRUST_PROXY?.trim().toLowerCase() === 'loopback',
    trustedProxyIps: trustedProxies,
    allowlistIps,
    allowedWsOrigins: parseCsvList(env.WS_ALLOWED_ORIGINS),
    maxUrlLength: parseOptionalIntEnv(env, 'SECURITY_MAX_URL_LENGTH'),
    windowMs: parseOptionalIntEnv(env, 'SECURITY_WINDOW_MS'),
    assetLimitPerWindow: parseOptionalIntEnv(env, 'SECURITY_ASSET_LIMIT'),
    pageLimitPerWindow: parseOptionalIntEnv(env, 'SECURITY_PAGE_LIMIT'),
    healthLimitPerWindow: parseOptionalIntEnv(env, 'SECURITY_HEALTH_LIMIT'),
    wsUpgradeLimitPerWindow: parseOptionalIntEnv(env, 'SECURITY_WS_UPGRADE_LIMIT'),
    maxConcurrentWsPerIp: parseOptionalIntEnv(env, 'SECURITY_MAX_CONCURRENT_WS'),
    banStrikeThreshold: parseOptionalIntEnv(env, 'SECURITY_BAN_THRESHOLD'),
    baseBanMs: parseOptionalIntEnv(env, 'SECURITY_BASE_BAN_MS'),
    maxBanMs: parseOptionalIntEnv(env, 'SECURITY_MAX_BAN_MS'),
    maxTrackedIps: parseOptionalIntEnv(env, 'SECURITY_MAX_TRACKED_IPS'),
    logCoalesceWindowMs: parseOptionalIntEnv(env, 'SECURITY_LOG_COALESCE_MS'),
  });
}

export function applySecurityHeaders(res: ServerResponse): void {
  try {
    res.removeHeader('X-Powered-By');
  } catch {
    // Ignore if response mock does not implement removeHeader
  }
  if (typeof res.setHeader !== 'function') return;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', DEFAULT_PERMISSIONS_POLICY);
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Content-Security-Policy', DEFAULT_CSP_HEADER);
}

export class HttpSecurityShield {
  private readonly config: SecurityShieldConfig;
  private readonly tracker: ThreatTracker;
  private readonly logCoalescer: SecurityLogCoalescer;
  private readonly logger: (line: string) => void;
  private sweepTimer: ReturnType<typeof setInterval> | null = null;
  private logFlushTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    partialConfig?: Partial<Record<string, unknown>>,
    logger: (line: string) => void = (line) => console.warn(line)
  ) {
    this.config = sanitizeSecurityConfig(partialConfig);
    this.tracker = new ThreatTracker(this.config);
    this.logCoalescer = new SecurityLogCoalescer(this.config.logCoalesceWindowMs, 200);
    this.logger = logger;

    const sweepEveryMs = Math.max(10_000, Math.min(60_000, this.config.strikeWindowMs));
    this.sweepTimer = setInterval(() => {
      this.tracker.sweepExpired(Date.now());
    }, sweepEveryMs);
    this.sweepTimer.unref();

    this.logFlushTimer = setInterval(() => {
      this.flushCoalescedLogs(Date.now(), false);
    }, this.config.logCoalesceWindowMs);
    this.logFlushTimer.unref();
  }

  public getConfig(): SecurityShieldConfig {
    return this.config;
  }

  public getStats(nowMs: number = Date.now()): SecurityStatsSnapshot {
    return this.tracker.getStats(nowMs);
  }

  public flushCoalescedLogs(nowMs: number = Date.now(), force: boolean = false): number {
    const entries = this.logCoalescer.flush(nowMs, force);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const banTag = e.bannedUntilMs > nowMs ? ` [BANNED until ${new Date(e.bannedUntilMs).toISOString()}]` : '';
      this.logger(
        `[SecurityShield] Blocked ${e.count}x ${e.category} from ${e.ip} (sample: ${e.samplePath})${banTag}`
      );
    }
    return entries.length;
  }

  public resolveRequestIp(req: IncomingMessage): string {
    return resolveClientIp(req.socket?.remoteAddress, req.headers, this.config);
  }

  private writeRejectedResponse(
    res: ServerResponse,
    statusCode: 400 | 403 | 405 | 414 | 429,
    retryAfterSec: number
  ): void {
    const headers: Record<string, string> = {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    };
    if (statusCode === 405) {
      headers.Allow = 'GET, HEAD';
    }
    if (retryAfterSec > 0 && (statusCode === 429 || statusCode === 403)) {
      headers['Retry-After'] = String(retryAfterSec);
    }
    res.writeHead(statusCode, headers);
    res.end(
      statusCode === 429
        ? 'Too Many Requests'
        : statusCode === 405
          ? 'Method Not Allowed'
          : statusCode === 414
            ? 'URI Too Long'
            : statusCode === 400
              ? 'Bad Request'
              : 'Forbidden'
    );
  }

  private rejectUpgradeSocket(
    socket: Duplex,
    statusCode: 400 | 403 | 429,
    retryAfterSec: number = 0
  ): void {
    const reason =
      statusCode === 429
        ? 'Too Many Requests'
        : statusCode === 400
          ? 'Bad Request'
          : 'Forbidden';
    const retryLine = retryAfterSec > 0 ? `Retry-After: ${retryAfterSec}\r\n` : '';
    try {
      socket.write(
        `HTTP/1.1 ${statusCode} ${reason}\r\nConnection: close\r\nContent-Type: text/plain\r\n${retryLine}\r\n${reason}`
      );
    } catch {
      // Ignore write error on closing socket
    }
    socket.destroy();
  }

  public handleHttpRequest(
    req: IncomingMessage,
    res: ServerResponse,
    nowMs: number = Date.now()
  ): HttpShieldHandleResult {
    applySecurityHeaders(res);

    const clientIp = this.resolveRequestIp(req);
    const inspection = inspectHttpRequestTarget(
      req.method,
      req.url,
      this.config.maxUrlLength
    );

    if (!this.config.enabled) {
      return { allowed: true, clientIp, inspection };
    }

    // 1. Check active ban & bucket rate limit BEFORE filesystem/body I/O
    const bucketDecision = this.tracker.checkAndConsume(clientIp, inspection.bucket, nowMs);
    if (!bucketDecision.allowed) {
      this.logCoalescer.record(
        clientIp,
        bucketDecision.violation || 'RATE_LIMIT',
        req.url ?? '/',
        nowMs,
        bucketDecision.bannedUntilMs
      );
      this.writeRejectedResponse(
        res,
        bucketDecision.statusCode as 403 | 429,
        bucketDecision.retryAfterSec
      );
      return { allowed: false, clientIp, inspection };
    }

    // 2. Check URL/method/probe inspection & accumulate strike score if malicious
    if (!inspection.allowed) {
      const category = inspection.violation || 'PROBE_PATH';
      const violationDecision = this.tracker.recordViolation(
        clientIp,
        category,
        inspection.strikeWeight,
        nowMs
      );
      this.logCoalescer.record(
        clientIp,
        category,
        req.url ?? '/',
        nowMs,
        violationDecision.bannedUntilMs
      );
      this.writeRejectedResponse(
        res,
        inspection.statusCode as 400 | 403 | 405 | 414,
        violationDecision.retryAfterSec
      );
      return { allowed: false, clientIp, inspection };
    }

    return { allowed: true, clientIp, inspection };
  }

  public handleWsUpgrade(
    req: IncomingMessage,
    socket: Duplex,
    nowMs: number = Date.now()
  ): WsUpgradeGuardResult {
    const noop = () => {};
    const clientIp = this.resolveRequestIp(req);

    if (!this.config.enabled) {
      return { allowed: true, clientIp, release: noop };
    }

    const inspection = inspectHttpRequestTarget(
      'GET',
      req.url,
      this.config.maxUrlLength
    );
    if (!inspection.allowed) {
      const cat = inspection.violation || 'PROBE_PATH';
      const d = this.tracker.recordViolation(clientIp, cat, inspection.strikeWeight, nowMs);
      this.logCoalescer.record(clientIp, cat, req.url ?? '/ws-community', nowMs, d.bannedUntilMs);
      this.rejectUpgradeSocket(socket, 403);
      return { allowed: false, clientIp, release: noop };
    }

    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : undefined;
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (!isAllowedWsOrigin(originHeader, hostHeader, this.config.allowedWsOrigins)) {
      const originDecision = this.tracker.recordViolation(
        clientIp,
        'WS_ORIGIN_DENIED',
        2,
        nowMs
      );
      this.logCoalescer.record(
        clientIp,
        'WS_ORIGIN_DENIED',
        originHeader || '/ws-community',
        nowMs,
        originDecision.bannedUntilMs
      );
      this.rejectUpgradeSocket(socket, 403, originDecision.retryAfterSec);
      return { allowed: false, clientIp, release: noop };
    }

    const rateDecision = this.tracker.checkAndConsume(clientIp, 'WS_UPGRADE', nowMs);
    if (!rateDecision.allowed) {
      this.logCoalescer.record(
        clientIp,
        rateDecision.violation || 'RATE_LIMIT',
        '/ws-community',
        nowMs,
        rateDecision.bannedUntilMs
      );
      this.rejectUpgradeSocket(
        socket,
        rateDecision.statusCode as 403 | 429,
        rateDecision.retryAfterSec
      );
      return { allowed: false, clientIp, release: noop };
    }

    const slotDecision = this.tracker.tryAcquireWsSlot(clientIp, nowMs);
    if (!slotDecision.allowed) {
      this.logCoalescer.record(
        clientIp,
        'WS_ABUSE',
        '/ws-community',
        nowMs,
        slotDecision.bannedUntilMs
      );
      this.rejectUpgradeSocket(
        socket,
        slotDecision.statusCode as 403 | 429,
        slotDecision.retryAfterSec
      );
      return { allowed: false, clientIp, release: noop };
    }

    let released = false;
    return {
      allowed: true,
      clientIp,
      release: () => {
        if (!released) {
          released = true;
          this.tracker.releaseWsSlot(clientIp);
        }
      },
    };
  }

  public reportClientAbuse(
    clientIp: string,
    category: SecurityViolationCategory,
    weight: number = 1,
    nowMs: number = Date.now()
  ): void {
    if (!this.config.enabled || !clientIp) return;
    const d = this.tracker.recordViolation(clientIp, category, weight, nowMs);
    this.logCoalescer.record(clientIp, category, '/ws-community', nowMs, d.bannedUntilMs);
  }

  public close(): void {
    this.flushCoalescedLogs(Date.now(), true);
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    if (this.logFlushTimer) {
      clearInterval(this.logFlushTimer);
      this.logFlushTimer = null;
    }
  }
}

export function createHttpSecurityShield(
  partialConfig?: Partial<Record<string, unknown>>,
  logger?: (line: string) => void
): HttpSecurityShield {
  return new HttpSecurityShield(partialConfig, logger);
}
