export type TrafficBucket = 'ASSET' | 'PAGE' | 'HEALTH' | 'WS_UPGRADE';

export type SecurityViolationCategory =
  | 'PROBE_PATH'
  | 'TRAVERSAL_OR_MALFORMED'
  | 'BAD_METHOD'
  | 'URI_TOO_LONG'
  | 'RATE_LIMIT'
  | 'WS_ABUSE'
  | 'WS_ORIGIN_DENIED'
  | 'BANNED';

export interface SecurityShieldConfig {
  readonly enabled: boolean;
  readonly maxUrlLength: number;
  readonly windowMs: number;
  readonly assetLimitPerWindow: number;
  readonly pageLimitPerWindow: number;
  readonly healthLimitPerWindow: number;
  readonly wsUpgradeLimitPerWindow: number;
  readonly maxConcurrentWsPerIp: number;
  readonly strikeWindowMs: number;
  readonly banStrikeThreshold: number;
  readonly baseBanMs: number;
  readonly maxBanMs: number;
  readonly maxTrackedIps: number;
  readonly logCoalesceWindowMs: number;
  readonly trustLoopbackProxy: boolean;
  readonly trustedProxyIps: ReadonlySet<string>;
  readonly allowlistIps: ReadonlySet<string>;
  readonly allowedWsOrigins: ReadonlySet<string>;
}

export interface RequestInspectionResult {
  readonly allowed: boolean;
  readonly statusCode: 200 | 400 | 403 | 405 | 414;
  readonly violation: SecurityViolationCategory | null;
  readonly strikeWeight: number;
  readonly normalizedPath: string;
  readonly bucket: TrafficBucket;
  readonly isSpaEligible: boolean;
}

const ALLOWED_HTTP_METHODS = new Set(['GET', 'HEAD']);

const FORBIDDEN_SCRIPT_EXTENSIONS = [
  '.php',
  '.phtml',
  '.php3',
  '.php4',
  '.php5',
  '.php7',
  '.phar',
  '.asp',
  '.aspx',
  '.jsp',
  '.jspx',
  '.cgi',
  '.pl',
  '.py',
  '.rb',
  '.sh',
  '.bash',
  '.bat',
  '.cmd',
  '.ps1',
  '.exe',
  '.dll',
];

const FORBIDDEN_SENSITIVE_EXTENSIONS = [
  '.env',
  '.sql',
  '.sqlite',
  '.bak',
  '.old',
  '.orig',
  '.swp',
  '.swo',
  '.log',
  '.ini',
  '.toml',
  '.yaml',
  '.yml',
  '.conf',
  '.htpasswd',
  '.htaccess',
];

const FORBIDDEN_PROBE_SEGMENTS = [
  'kcfinder',
  'filemanager',
  'responsive_filemanager',
  'ckeditor',
  'fckeditor',
  'tinymce',
  'elfinder',
  'wp-admin',
  'wp-login',
  'wp-content',
  'wp-includes',
  'wordpress',
  'phpmyadmin',
  'pma',
  'adminer',
  'xmlrpc',
  'cgi-bin',
  '/admin/',
  '/administrator/',
  '/vendor/phpunit',
  '/actuator',
  '/.git',
  '/.svn',
  '/.hg',
  '/.env',
  '/.aws',
  '/.ssh',
  '/.well-known/security.txt/../',
  'etc/passwd',
  'win.ini',
];

const FORBIDDEN_EXACT_FILES = [
  '/package.json',
  '/package-lock.json',
  '/tsconfig.json',
  '/composer.json',
  '/composer.lock',
  '/.gitignore',
  '/docker-compose.yml',
  '/dockerfile',
];

const QUERY_ATTACK_PATTERNS = [
  '<script',
  '</script',
  'javascript:',
  'union select',
  'base64_decode(',
  'eval(',
  'phpinfo(',
  '../',
  '..\\',
];

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.floor(value);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

function toStringSet(value: unknown): ReadonlySet<string> {
  if (value instanceof Set) {
    const out = new Set<string>();
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) {
        out.add(item.trim());
      }
    }
    return out;
  }
  if (Array.isArray(value)) {
    const out = new Set<string>();
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) {
        out.add(item.trim());
      }
    }
    return out;
  }
  return new Set<string>();
}

function toOriginSet(value: unknown): ReadonlySet<string> {
  const rawSet = toStringSet(value);
  const out = new Set<string>();
  for (const entry of rawSet) {
    const lower = entry.toLowerCase().replace(/\/+$/, '');
    if (lower.startsWith('http://') || lower.startsWith('https://')) {
      out.add(lower);
    }
  }
  return out;
}

export function sanitizeSecurityConfig(
  raw?: Partial<Record<string, unknown>>
): SecurityShieldConfig {
  const record = raw && typeof raw === 'object' ? raw : {};
  const enabled = typeof record.enabled === 'boolean' ? record.enabled : true;
  const baseBanMs = clampInt(record.baseBanMs, 5_000, 3_600_000, 60_000);
  const maxBanMs = clampInt(record.maxBanMs, baseBanMs, 86_400_000, 900_000);

  return {
    enabled,
    maxUrlLength: clampInt(record.maxUrlLength, 128, 4096, 512),
    windowMs: clampInt(record.windowMs, 1_000, 300_000, 10_000),
    assetLimitPerWindow: clampInt(record.assetLimitPerWindow, 20, 2000, 180),
    pageLimitPerWindow: clampInt(record.pageLimitPerWindow, 10, 1000, 60),
    healthLimitPerWindow: clampInt(record.healthLimitPerWindow, 5, 600, 30),
    wsUpgradeLimitPerWindow: clampInt(record.wsUpgradeLimitPerWindow, 3, 200, 20),
    maxConcurrentWsPerIp: clampInt(record.maxConcurrentWsPerIp, 1, 100, 8),
    strikeWindowMs: clampInt(record.strikeWindowMs, 5_000, 600_000, 60_000),
    banStrikeThreshold: clampInt(record.banStrikeThreshold, 2, 50, 5),
    baseBanMs,
    maxBanMs,
    maxTrackedIps: clampInt(record.maxTrackedIps, 100, 100_000, 10_000),
    logCoalesceWindowMs: clampInt(record.logCoalesceWindowMs, 500, 60_000, 5_000),
    trustLoopbackProxy:
      typeof record.trustLoopbackProxy === 'boolean' ? record.trustLoopbackProxy : false,
    trustedProxyIps: toStringSet(record.trustedProxyIps),
    allowlistIps: toStringSet(record.allowlistIps),
    allowedWsOrigins: toOriginSet(record.allowedWsOrigins),
  };
}

export function normalizeRequestPath(
  rawUrl: string
):
  | { ok: true; path: string; rawQuery: string }
  | { ok: false; reason: 'NULL_BYTE' | 'MALFORMED_ENCODING' | 'EMPTY' } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, reason: 'EMPTY' };
  }
  if (rawUrl.includes('\0')) {
    return { ok: false, reason: 'NULL_BYTE' };
  }

  const hashIdx = rawUrl.indexOf('#');
  const withoutFragment = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const qIdx = withoutFragment.indexOf('?');
  const rawPath = qIdx >= 0 ? withoutFragment.slice(0, qIdx) : withoutFragment;
  const rawQuery = qIdx >= 0 ? withoutFragment.slice(qIdx + 1) : '';

  // Decode up to 2 passes to catch double-encoded traversal (%252e%252e)
  let decodedPath = rawPath || '/';
  for (let pass = 0; pass < 2; pass++) {
    try {
      const next = decodeURIComponent(decodedPath);
      if (next.includes('\0')) {
        return { ok: false, reason: 'NULL_BYTE' };
      }
      if (next === decodedPath) break;
      decodedPath = next;
    } catch {
      return { ok: false, reason: 'MALFORMED_ENCODING' };
    }
  }

  if (decodedPath.includes('\\')) {
    decodedPath = decodedPath.replace(/\\/g, '/');
  }
  const collapsed = decodedPath.replace(/\/{2,}/g, '/');
  const finalPath = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  return { ok: true, path: finalPath, rawQuery };
}

function classifyBucket(lowerPath: string): TrafficBucket {
  if (lowerPath === '/health') return 'HEALTH';
  if (lowerPath === '/ws-community' || lowerPath.startsWith('/ws-community/')) {
    return 'WS_UPGRADE';
  }
  if (
    lowerPath.startsWith('/assets/') ||
    lowerPath.startsWith('/models/') ||
    lowerPath.startsWith('/audio/') ||
    lowerPath.endsWith('.js') ||
    lowerPath.endsWith('.mjs') ||
    lowerPath.endsWith('.css') ||
    lowerPath.endsWith('.png') ||
    lowerPath.endsWith('.jpg') ||
    lowerPath.endsWith('.jpeg') ||
    lowerPath.endsWith('.webp') ||
    lowerPath.endsWith('.svg') ||
    lowerPath.endsWith('.woff2') ||
    lowerPath.endsWith('.mp3') ||
    lowerPath.endsWith('.wav') ||
    lowerPath.endsWith('.ogg') ||
    lowerPath.endsWith('.gltf') ||
    lowerPath.endsWith('.bin') ||
    lowerPath.endsWith('.ico')
  ) {
    return 'ASSET';
  }
  return 'PAGE';
}

function extractPosixExt(lowerPath: string): string {
  const lastSlash = lowerPath.lastIndexOf('/');
  const basename = lastSlash >= 0 ? lowerPath.slice(lastSlash + 1) : lowerPath;
  const dotIdx = basename.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return basename.slice(dotIdx);
}

function hasHiddenDotSegment(lowerPath: string): boolean {
  const parts = lowerPath.split('/');
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i];
    if (seg.length > 1 && seg.startsWith('.') && seg !== '.well-known') {
      return true;
    }
  }
  return false;
}

export function inspectHttpRequestTarget(
  method: string | undefined,
  rawUrl: string | undefined,
  maxUrlLength: number = 512
): RequestInspectionResult {
  const safeMaxLen = clampInt(maxUrlLength, 128, 4096, 512);
  const urlStr = typeof rawUrl === 'string' ? rawUrl : '/';

  if (urlStr.length > safeMaxLen) {
    return {
      allowed: false,
      statusCode: 414,
      violation: 'URI_TOO_LONG',
      strikeWeight: 2,
      normalizedPath: '/',
      bucket: 'PAGE',
      isSpaEligible: false,
    };
  }

  const parsed = normalizeRequestPath(urlStr);
  if (!parsed.ok) {
    return {
      allowed: false,
      statusCode: 400,
      violation: 'TRAVERSAL_OR_MALFORMED',
      strikeWeight: 2,
      normalizedPath: '/',
      bucket: 'PAGE',
      isSpaEligible: false,
    };
  }

  const upperMethod = (method || '').toUpperCase();
  const lowerPath = parsed.path.toLowerCase();
  const bucket = classifyBucket(lowerPath);

  if (!ALLOWED_HTTP_METHODS.has(upperMethod)) {
    return {
      allowed: false,
      statusCode: 405,
      violation: 'BAD_METHOD',
      strikeWeight: 1,
      normalizedPath: parsed.path,
      bucket,
      isSpaEligible: false,
    };
  }

  if (
    lowerPath.includes('..') ||
    lowerPath.includes('\0') ||
    hasHiddenDotSegment(lowerPath)
  ) {
    return {
      allowed: false,
      statusCode: 403,
      violation: 'TRAVERSAL_OR_MALFORMED',
      strikeWeight: 2,
      normalizedPath: parsed.path,
      bucket,
      isSpaEligible: false,
    };
  }

  const ext = extractPosixExt(lowerPath);
  if (
    FORBIDDEN_SCRIPT_EXTENSIONS.includes(ext) ||
    FORBIDDEN_SENSITIVE_EXTENSIONS.includes(ext) ||
    FORBIDDEN_EXACT_FILES.includes(lowerPath)
  ) {
    return {
      allowed: false,
      statusCode: 403,
      violation: 'PROBE_PATH',
      strikeWeight: 2,
      normalizedPath: parsed.path,
      bucket,
      isSpaEligible: false,
    };
  }

  for (let i = 0; i < FORBIDDEN_PROBE_SEGMENTS.length; i++) {
    if (lowerPath.includes(FORBIDDEN_PROBE_SEGMENTS[i])) {
      return {
        allowed: false,
        statusCode: 403,
        violation: 'PROBE_PATH',
        strikeWeight: 2,
        normalizedPath: parsed.path,
        bucket,
        isSpaEligible: false,
      };
    }
  }

  if (parsed.rawQuery) {
    let decodedQuery = parsed.rawQuery;
    try {
      decodedQuery = decodeURIComponent(parsed.rawQuery);
    } catch {
      return {
        allowed: false,
        statusCode: 400,
        violation: 'TRAVERSAL_OR_MALFORMED',
        strikeWeight: 2,
        normalizedPath: parsed.path,
        bucket,
        isSpaEligible: false,
      };
    }
    const lowerQuery = decodedQuery.toLowerCase();
    for (let i = 0; i < QUERY_ATTACK_PATTERNS.length; i++) {
      if (lowerQuery.includes(QUERY_ATTACK_PATTERNS[i])) {
        return {
          allowed: false,
          statusCode: 403,
          violation: 'PROBE_PATH',
          strikeWeight: 2,
          normalizedPath: parsed.path,
          bucket,
          isSpaEligible: false,
        };
      }
    }
  }

  const isSpaEligible =
    ext === '' &&
    bucket === 'PAGE' &&
    !lowerPath.startsWith('/assets/') &&
    !lowerPath.startsWith('/ws-community') &&
    lowerPath !== '/health';

  return {
    allowed: true,
    statusCode: 200,
    violation: null,
    strikeWeight: 0,
    normalizedPath: parsed.path,
    bucket,
    isSpaEligible,
  };
}

export function isAllowedWsOrigin(
  originHeader: string | undefined,
  hostHeader: string | undefined,
  allowedOrigins: ReadonlySet<string>
): boolean {
  const normalizedOrigin = originHeader
    ? originHeader.trim().toLowerCase().replace(/\/+$/, '')
    : '';

  if (allowedOrigins.size > 0) {
    if (!normalizedOrigin) return false;
    return allowedOrigins.has(normalizedOrigin);
  }

  // Non-browser / CLI checks without Origin header allowed when explicit allowlist is unset
  if (!normalizedOrigin) {
    return true;
  }

  if (!hostHeader) {
    return false;
  }
  const cleanHost = hostHeader.trim().toLowerCase();
  const originHost = normalizedOrigin.replace(/^https?:\/\//, '');
  return originHost === cleanHost;
}
