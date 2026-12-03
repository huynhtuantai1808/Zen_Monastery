import { describe, it, expect } from 'vitest';
import {
  normalizeIpAddress,
  isValidIpLiteral,
  resolveClientIp,
} from '../../../server/src/domain/ipResolver';

describe('ipResolver domain & proxy anti-spoofing (T013)', () => {
  it('normalizes IPv4-mapped IPv6 literals and validates IPv4/IPv6 syntax strictly', () => {
    expect(normalizeIpAddress('::ffff:127.0.0.1')).toBe('127.0.0.1');
    expect(normalizeIpAddress(' ::FFFF:203.0.113.5 ')).toBe('203.0.113.5');
    expect(normalizeIpAddress('[2001:db8::1]')).toBe('2001:db8::1');
    expect(normalizeIpAddress(undefined)).toBe('0.0.0.0');

    expect(isValidIpLiteral('127.0.0.1')).toBe(true);
    expect(isValidIpLiteral('203.0.113.45')).toBe(true);
    expect(isValidIpLiteral('2001:db8::1')).toBe(true);
    expect(isValidIpLiteral('999.0.0.1')).toBe(false);
    expect(isValidIpLiteral('not-an-ip; drop table')).toBe(false);
    expect(isValidIpLiteral('')).toBe(false);
  });

  it('ignores spoofed proxy headers from untrusted callers and resolves real client IP from trusted proxies (FR-006)', () => {
    const strictConfig = {
      trustLoopbackProxy: false,
      trustedProxyIps: new Set<string>(),
    };

    // Untrusted client sending X-Forwarded-For cannot spoof its identity
    expect(
      resolveClientIp(
        '::ffff:198.51.100.44',
        {
          'x-forwarded-for': '203.0.113.1',
          'x-real-ip': '203.0.113.2',
          'cf-connecting-ip': '203.0.113.3',
        },
        strictConfig
      )
    ).toBe('198.51.100.44');

    const loopbackProxyConfig = {
      trustLoopbackProxy: true,
      trustedProxyIps: new Set<string>(),
    };

    // Trusted loopback proxy extracts right-most non-trusted hop safely
    expect(
      resolveClientIp(
        '::ffff:127.0.0.1',
        { 'x-forwarded-for': '198.51.100.99, 127.0.0.1' },
        loopbackProxyConfig
      )
    ).toBe('198.51.100.99');

    // Trusted proxy respects CF-Connecting-IP / X-Real-IP when valid
    expect(
      resolveClientIp(
        '10.0.0.2',
        { 'cf-connecting-ip': '203.0.113.77', 'x-real-ip': '203.0.113.88' },
        { trustLoopbackProxy: false, trustedProxyIps: new Set(['10.0.0.2']) }
      )
    ).toBe('203.0.113.77');

    // Rejects poisoned header payload cleanly back to direct socket IP
    expect(
      resolveClientIp(
        '127.0.0.1',
        { 'x-forwarded-for': 'evil_payload<script>' },
        loopbackProxyConfig
      )
    ).toBe('127.0.0.1');
  });
});
