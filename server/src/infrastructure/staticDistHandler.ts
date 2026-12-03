import fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import path from 'node:path';
import { inspectHttpRequestTarget } from '../domain/securityPolicy';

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
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
};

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
  res: ServerResponse
): boolean {
  const inspection = inspectHttpRequestTarget('GET', reqUrl);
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

  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    fileToSend = target;
  } else if (
    inspection.isSpaEligible &&
    fs.existsSync(indexFile) &&
    fs.statSync(indexFile).isFile()
  ) {
    fileToSend = indexFile;
  }

  if (!fileToSend) {
    return false;
  }

  const isHtml = fileToSend.endsWith('.html');
  res.writeHead(200, {
    'Content-Type': getMimeType(fileToSend),
    'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  fs.createReadStream(fileToSend).pipe(res);
  return true;
}
