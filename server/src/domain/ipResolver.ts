import type { SecurityShieldConfig } from './securityPolicy';

const IPV4_PART_REGEX = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IPV6_HEX_GROUP_REGEX = /^[0-9a-f]{1,4}$/i;

export function isValidIpLiteral(ip: string): boolean {
  if (!ip || typeof ip !== 'string' || ip.length > 45) {
    return false;
  }

  if (ip.includes('.')) {
    const octets = ip.split('.');
    if (octets.length !== 4) return false;
    for (let i = 0; i < 4; i++) {
      if (!IPV4_PART_REGEX.test(octets[i])) return false;
    }
    return true;
  }

  if (!ip.includes(':')) {
    return false;
  }

  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) {
    return false;
  }

  let groupCount = 0;
  for (let p = 0; p < doubleColonParts.length; p++) {
    const part = doubleColonParts[p];
    if (part === '') continue;
    const groups = part.split(':');
    for (let g = 0; g < groups.length; g++) {
      if (!IPV6_HEX_GROUP_REGEX.test(groups[g])) return false;
      groupCount++;
    }
  }

  if (doubleColonParts.length === 2) {
    return groupCount < 8;
  }
  return groupCount === 8;
}

export function normalizeIpAddress(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') {
    return '0.0.0.0';
  }

  let cleaned = raw.trim();
  if (!cleaned) {
    return '0.0.0.0';
  }

  if (cleaned.startsWith('[')) {
    const endBracket = cleaned.indexOf(']');
    if (endBracket > 1) {
      cleaned = cleaned.slice(1, endBracket);
    }
  }

  const lower = cleaned.toLowerCase();
  if (lower.startsWith('::ffff:')) {
    cleaned = cleaned.slice(7);
  }

  // Strip optional IPv4 :port suffix
  const colonIdx = cleaned.indexOf(':');
  if (cleaned.includes('.') && colonIdx > 0 && cleaned.indexOf(':', colonIdx + 1) === -1) {
    cleaned = cleaned.slice(0, colonIdx);
  }

  // Strip IPv6 zone id (%eth0)
  const zoneIdx = cleaned.indexOf('%');
  if (zoneIdx > 0) {
    cleaned = cleaned.slice(0, zoneIdx);
  }

  if (!isValidIpLiteral(cleaned)) {
    return '0.0.0.0';
  }
  return cleaned.toLowerCase();
}

function readSingleHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const val = headers[name];
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  return undefined;
}

function isTrustedProxyIp(
  ip: string,
  config: Pick<SecurityShieldConfig, 'trustLoopbackProxy' | 'trustedProxyIps'>
): boolean {
  if (config.trustedProxyIps.has(ip)) {
    return true;
  }
  if (config.trustLoopbackProxy && (ip === '127.0.0.1' || ip === '::1')) {
    return true;
  }
  return false;
}

export function resolveClientIp(
  socketRemoteAddress: string | undefined,
  headers: Record<string, string | string[] | undefined>,
  config: Pick<SecurityShieldConfig, 'trustLoopbackProxy' | 'trustedProxyIps'>
): string {
  const socketIp = normalizeIpAddress(socketRemoteAddress);
  if (!isTrustedProxyIp(socketIp, config)) {
    return socketIp;
  }

  const cfIp = readSingleHeader(headers, 'cf-connecting-ip');
  if (cfIp) {
    const normalizedCf = normalizeIpAddress(cfIp);
    if (normalizedCf !== '0.0.0.0') {
      return normalizedCf;
    }
  }

  const realIp = readSingleHeader(headers, 'x-real-ip');
  if (realIp) {
    const normalizedReal = normalizeIpAddress(realIp);
    if (normalizedReal !== '0.0.0.0') {
      return normalizedReal;
    }
  }

  const xff = readSingleHeader(headers, 'x-forwarded-for');
  if (xff) {
    const parts = xff.split(',');
    for (let i = parts.length - 1; i >= 0; i--) {
      const candidate = normalizeIpAddress(parts[i]);
      if (candidate !== '0.0.0.0' && !isTrustedProxyIp(candidate, config)) {
        return candidate;
      }
    }
  }

  return socketIp;
}
