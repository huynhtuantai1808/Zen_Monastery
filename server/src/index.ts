import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createEventBus } from './infrastructure/kafkaEventPipeline';
import { serveDistStaticFile } from './infrastructure/staticDistHandler';
import { CommunityRelayServer } from './infrastructure/wsRelayServer';

const PORT = Number(process.env.COMMUNITY_PORT || process.env.PORT || 3001);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

async function bootstrap() {
  const eventBus = await createEventBus();
  const serveStatic =
    process.env.SERVE_DIST !== 'false' && fs.existsSync(path.join(DIST_DIR, 'index.html'));

  const server = http.createServer((req, res) => {
    const reqUrl = req.url ?? '/';
    if (reqUrl === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          ...relay.getStats(),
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
      if (serveDistStaticFile(DIST_DIR, reqUrl, res)) {
        return;
      }
    }

    res.writeHead(404);
    res.end();
  });

  const relay = new CommunityRelayServer(server, eventBus);

  server.listen(PORT, () => {
    console.info(
      `[CommunityServer] Listening on http://localhost:${PORT} (WS path: /ws-community, mode: ${eventBus.mode}, staticDist: ${serveStatic})`
    );
  });

  const shutdown = async () => {
    console.info('[CommunityServer] Shutting down...');
    await relay.close();
    await eventBus.close();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void bootstrap();
