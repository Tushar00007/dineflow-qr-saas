const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

function getDbSslConfig() {
  if (process.env.DB_SSL !== 'true') {
    return undefined;
  }
  const config = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false'
  };
  if (process.env.DB_SSL_CA) {
    config.ca = process.env.DB_SSL_CA.replace(/\\n/g, '\n');
  }
  return config;
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:4200',
  publicMenuBaseUrl: process.env.PUBLIC_MENU_BASE_URL || 'http://localhost:4200',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'dineflow_saas',
    ssl: getDbSslConfig()
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dineflow_dev_super_secret_jwt_key_2026_change_in_prod',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h'
  },
  serviceRequestCooldownSeconds: parseInt(process.env.SERVICE_REQUEST_COOLDOWN_SECONDS || '120', 10),
  uploadMaxFileSizeBytes: parseInt(process.env.UPLOAD_MAX_FILE_SIZE_MB || '5', 10) * 1024 * 1024
};
