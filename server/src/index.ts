import http from 'node:http';
import { createEventBus } from './infrastructure/kafkaEventPipeline';
import { CommunityRelayServer } from './infrastructure/wsRelayServer';

const PORT = Number(process.env.COMMUNITY_PORT || 3001);

async function bootstrap() {
  const eventBus = await createEventBus();

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          ...relay.getStats(),
        })
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const relay = new CommunityRelayServer(server, eventBus);

  server.listen(PORT, () => {
    console.info(
      `[CommunityServer] Listening on http://localhost:${PORT} (WS path: /ws-community, mode: ${eventBus.mode})`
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
