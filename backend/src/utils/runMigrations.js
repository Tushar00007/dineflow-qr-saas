const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function runMigrations() {
  const schemaPath = path.resolve(__dirname, '../../../database/schema.sql');
  const safeDb = String(env.db.database || 'dineflow_saas').replace(/[^a-zA-Z0-9_]/g, '');
  const sql = fs.readFileSync(schemaPath, 'utf8').replace(/`dineflow_saas`/g, `\`${safeDb}\``);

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
    console.log('[DB] Schema migrated successfully.');
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[DB] Migration failed:', err);
      process.exit(1);
    });
}

module.exports = runMigrations;
