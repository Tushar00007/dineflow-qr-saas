const http = require('http');
const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');
const { initSocketServer } = require('./sockets/socketServer');

async function startServer() {
  try {
    await db.query('SELECT 1');
    console.log('[DB] MySQL connection pool verified.');
  } catch (err) {
    console.error('[DB] Failed to connect to MySQL:', err.message);
    process.exit(1);
  }

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[API] DineFlow QR SaaS server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

startServer();
