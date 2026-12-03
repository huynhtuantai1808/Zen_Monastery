import fs from 'node:fs';
import type { IncomingHttpHeaders, ServerResponse } from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { inspectHttpRequestTarget } from '../domain/securityPolicy';
import {
  isCompressibleExtension,
  parseByteRangeHeader,
  selectResponseEncoding,
} from '../domain/staticAssetNegotiation';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
};

const MIN_COMPRESS_BYTES = 1024;

export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] ?? 'application/octet-stream';
}

/**
 * Resolves a request URL safely inside `distDir`, blocking null bytes,
 * malformed percent-encodings, and path traversal outside the build root.
 */
export function resolveSafeDistPath(distDir: string, rawUrl: string): string | null {
  if (!rawUrl || rawUrl.includes('\0')) return null;

  const cleanUrl = rawUrl.split('?')[0]?.split('#')[0] ?? '/';
  let decoded: string;
  try {
    decoded = decodeURIComponent(cleanUrl);
  } catch {
    return null;
  }

  if (decoded.includes('\0') || decoded.includes('\\')) return null;

  const normalizedRoot = path.resolve(distDir);
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const resolved = path.resolve(normalizedRoot, rel);

  if (resolved !== normalizedRoot && !resolved.startsWith(normalizedRoot + path.sep)) {
    return null;
  }
  return resolved;
}

export function serveDistStaticFile(
  distDir: string,
  reqUrl: string,
  res: ServerResponse,
  reqHeaders?: IncomingHttpHeaders,
  method: string = 'GET'
): boolean {
  const inspection = inspectHttpRequestTarget(method, reqUrl);
  if (!inspection.allowed) {
    res.writeHead(inspection.statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(inspection.statusCode === 414 ? 'URI Too Long' : 'Forbidden');
    return true;
  }

  const target = resolveSafeDistPath(distDir, inspection.normalizedPath);
  if (!target) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return true;
  }

  const indexFile = path.join(path.resolve(distDir), 'index.html');
  let fileToSend: string | null = null;
  let fileStat: fs.Stats | null = null;

  if (fs.existsSync(target)) {
    const targetStat = fs.statSync(target);
    if (targetStat.isFile()) {
      fileToSend = target;
      fileStat = targetStat;
    }
  }

  if (!fileToSend && inspection.isSpaEligible && fs.existsSync(indexFile)) {
    const idxStat = fs.statSync(indexFile);
    if (idxStat.isFile()) {
      fileToSend = indexFile;
      fileStat = idxStat;
    }
  }

  if (!fileToSend || !fileStat) {
    return false;
  }

  const ext = path.extname(fileToSend).toLowerCase();
  const isHtml = ext === '.html';
  const cacheControl = isHtml ? 'no-cache' : 'public, max-age=31536000, immutable';
  const contentType = getMimeType(fileToSend);
  const isHead = method.toUpperCase() === 'HEAD';

  const range = parseByteRangeHeader(reqHeaders?.range, fileStat.size);
  if (range.kind === 'UNSATISFIABLE') {
    res.writeHead(416, {
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes */${fileStat.size}`,
    });
    res.end();
    return true;
  }

  if (range.kind === 'SATISFIABLE') {
    res.writeHead(206, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${range.start}-${range.end}/${fileStat.size}`,
      'Content-Length': String(range.length),
    });
    if (isHead) {
      res.end();
      return true;
    }
    fs.createReadStream(fileToSend, { start: range.start, end: range.end }).pipe(res);
    return true;
  }

  const encoding =
    fileStat.size >= MIN_COMPRESS_BYTES
      ? selectResponseEncoding(reqHeaders?.['accept-encoding'], ext)
      : 'identity';

  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    'Accept-Ranges': 'bytes',
  };

  if (isCompressibleExtension(ext)) {
    headers.Vary = 'Accept-Encoding';
  }

  if (encoding === 'br') {
    headers['Content-Encoding'] = 'br';
    res.writeHead(200, headers);
    if (isHead) {
      res.end();
      return true;
    }
    const compressor = zlib.createBrotliCompress({
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
    });
    fs.createReadStream(fileToSend).pipe(compressor).pipe(res);
    return true;
  }

  if (encoding === 'gzip') {
    headers['Content-Encoding'] = 'gzip';
    res.writeHead(200, headers);
    if (isHead) {
      res.end();
      return true;
    }
    const compressor = zlib.createGzip({ level: 6 });
    fs.createReadStream(fileToSend).pipe(compressor).pipe(res);
    return true;
  }

  headers['Content-Length'] = String(fileStat.size);
  res.writeHead(200, headers);
  if (isHead) {
    res.end();
    return true;
  }
  fs.createReadStream(fileToSend).pipe(res);
  return true;
}
