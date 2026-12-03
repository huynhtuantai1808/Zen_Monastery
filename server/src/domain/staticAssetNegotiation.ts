export type ResponseEncoding = 'br' | 'gzip' | 'identity';

export type ByteRangeParseResult =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'SATISFIABLE'; readonly start: number; readonly end: number; readonly length: number }
  | { readonly kind: 'UNSATISFIABLE' };

const COMPRESSIBLE_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.svg',
  '.gltf',
  '.bin',
  '.txt',
  '.xml',
]);

export function isCompressibleExtension(ext: string): boolean {
  return COMPRESSIBLE_EXTENSIONS.has(ext.toLowerCase());
}

function isEncodingAllowed(headerLower: string, codec: 'br' | 'gzip'): boolean {
  const parts = headerLower.split(',');
  for (let i = 0; i < parts.length; i++) {
    const token = parts[i].trim();
    if (!token) continue;
    const [namePart, ...params] = token.split(';');
    if (namePart.trim() !== codec) continue;
    for (let j = 0; j < params.length; j++) {
      const p = params[j].trim();
      if (p.startsWith('q=')) {
        const q = Number(p.slice(2));
        if (Number.isFinite(q) && q <= 0) {
          return false;
        }
      }
    }
    return true;
  }
  return false;
}

export function selectResponseEncoding(
  acceptEncodingHeader: string | string[] | undefined,
  ext: string
): ResponseEncoding {
  if (!isCompressibleExtension(ext)) {
    return 'identity';
  }

  const raw = Array.isArray(acceptEncodingHeader)
    ? acceptEncodingHeader.join(',')
    : acceptEncodingHeader;
  if (!raw || typeof raw !== 'string') {
    return 'identity';
  }

  const lower = raw.toLowerCase();
  if (isEncodingAllowed(lower, 'br')) {
    return 'br';
  }
  if (isEncodingAllowed(lower, 'gzip')) {
    return 'gzip';
  }
  return 'identity';
}

export function parseByteRangeHeader(
  rangeHeader: string | string[] | undefined,
  totalSize: number
): ByteRangeParseResult {
  const raw = Array.isArray(rangeHeader) ? rangeHeader[0] : rangeHeader;
  if (!raw || typeof raw !== 'string') {
    return { kind: 'NONE' };
  }

  const trimmed = raw.trim().toLowerCase();
  if (!trimmed.startsWith('bytes=')) {
    return { kind: 'NONE' };
  }

  const spec = trimmed.slice(6).trim();
  if (!spec || spec.includes(',')) {
    // Multi-range not synthesized; fall back cleanly to full representation
    return { kind: 'NONE' };
  }

  if (!Number.isFinite(totalSize) || totalSize <= 0) {
    return { kind: 'UNSATISFIABLE' };
  }

  const dashIdx = spec.indexOf('-');
  if (dashIdx === -1) {
    return { kind: 'UNSATISFIABLE' };
  }

  const startStr = spec.slice(0, dashIdx).trim();
  const endStr = spec.slice(dashIdx + 1).trim();

  if (startStr === '') {
    // Suffix byte range: bytes=-<suffixLength>
    if (!/^\d+$/.test(endStr)) {
      return { kind: 'UNSATISFIABLE' };
    }
    const suffixLen = Number(endStr);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
      return { kind: 'UNSATISFIABLE' };
    }
    const start = Math.max(0, totalSize - suffixLen);
    const end = totalSize - 1;
    return {
      kind: 'SATISFIABLE',
      start,
      end,
      length: end - start + 1,
    };
  }

  if (!/^\d+$/.test(startStr)) {
    return { kind: 'UNSATISFIABLE' };
  }
  const start = Number(startStr);
  if (!Number.isFinite(start) || start < 0 || start >= totalSize) {
    return { kind: 'UNSATISFIABLE' };
  }

  let end = totalSize - 1;
  if (endStr !== '') {
    if (!/^\d+$/.test(endStr)) {
      return { kind: 'UNSATISFIABLE' };
    }
    const parsedEnd = Number(endStr);
    if (!Number.isFinite(parsedEnd) || parsedEnd < start) {
      return { kind: 'UNSATISFIABLE' };
    }
    end = Math.min(parsedEnd, totalSize - 1);
  }

  return {
    kind: 'SATISFIABLE',
    start,
    end,
    length: end - start + 1,
  };
}
