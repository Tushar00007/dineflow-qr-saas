const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function runSeed() {
  const seedPath = path.resolve(__dirname, '../../../database/seed.sql');
  const safeDb = String(env.db.database || 'dineflow_saas').replace(/[^a-zA-Z0-9_]/g, '');
  const sql = fs.readFileSync(seedPath, 'utf8').replace(/`dineflow_saas`/g, `\`${safeDb}\``);

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    ...(env.db.ssl ? { ssl: env.db.ssl } : {}),
    multipleStatements: true
  });

  try {
    await connection.query(sql);
    console.log('[DB] Seed data applied successfully.');
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DB] Seed failed:', err);
      process.exit(1);
    });
}

module.exports = runSeed;
