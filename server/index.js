import { createApp } from './app.js';

const PORT = Number.parseInt(process.env.PORT || '4173', 10);
const HOST = process.env.HOST || '127.0.0.1';

const { app, db } = createApp();

const server = app.listen(PORT, HOST, () => {
  console.log(`Workdesk server running at http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
