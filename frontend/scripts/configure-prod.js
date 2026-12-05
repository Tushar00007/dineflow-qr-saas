const fs = require('fs');
const path = require('path');

const rawBackendUrl = (process.env.BACKEND_URL || '').trim().replace(/\/+$/, '');
if (!rawBackendUrl) {
  console.log('[Build] BACKEND_URL not set; keeping default src/environments/environment.prod.ts');
  process.exit(0);
}

const targetPath = path.resolve(__dirname, '../src/environments/environment.prod.ts');
const content = `export const environment = {
  production: true,
  apiUrl: '${rawBackendUrl}/api',
  socketUrl: '${rawBackendUrl}',
  mediaBaseUrl: '${rawBackendUrl}'
};
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log(`[Build] Configured production backend URL: ${rawBackendUrl}`);
