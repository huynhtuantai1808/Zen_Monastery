import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createEventBus } from './infrastructure/kafkaEventPipeline';
import {
  createHttpSecurityShield,
  loadSecurityConfigFromEnv,
} from './infrastructure/httpSecurityMiddleware';
import { serveDistStaticFile } from './infrastructure/staticDistHandler';
import { CommunityRelayServer } from './infrastructure/wsRelayServer';

const PORT = Number(process.env.COMMUNITY_PORT || process.env.PORT || 3001);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

async function bootstrap() {
  const eventBus = await createEventBus();
  const securityConfig = loadSecurityConfigFromEnv(process.env);
  const securityShield = createHttpSecurityShield(securityConfig as unknown as Record<string, unknown>);
  const serveStatic =
    process.env.SERVE_DIST !== 'false' && fs.existsSync(path.join(DIST_DIR, 'index.html'));

  const server = http.createServer((req, res) => {
    const guard = securityShield.handleHttpRequest(req, res);
    if (!guard.allowed) {
      return;
    }

    const reqUrl = guard.inspection.normalizedPath;
    if (reqUrl === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          ...relay.getStats(),
          security: securityShield.getStats(),
        })
      );
      return;
    }

    if (reqUrl.startsWith('/ws-community')) {
      res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Upgrade Required');
      return;
    }

    if (serveStatic && (req.method === 'GET' || req.method === 'HEAD')) {
      if (serveDistStaticFile(DIST_DIR, req.url ?? '/', res, req.headers, req.method)) {
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  });

  // Slowloris & HTTP header flood hardening
  server.requestTimeout = 10_000;
  server.headersTimeout = 5_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 64;

  const relay = new CommunityRelayServer(server, eventBus, undefined, {
    upgradeGuard: (req, socket) => securityShield.handleWsUpgrade(req, socket),
    onClientAbuse: (clientIp, category, weight) =>
      securityShield.reportClientAbuse(clientIp, category, weight),
  });

  server.listen(PORT, () => {
    console.info(
      `[CommunityServer] Listening on http://localhost:${PORT} (WS path: /ws-community, mode: ${eventBus.mode}, staticDist: ${serveStatic}, shield: ${securityConfig.enabled}, trustLoopbackProxy: ${securityConfig.trustLoopbackProxy})`
    );
  });

  const shutdown = async () => {
    console.info('[CommunityServer] Shutting down...');
    securityShield.close();
    await relay.close();
    await eventBus.close();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrap();
