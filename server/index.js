import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthManager } from './auth.js';
import { createDatabase } from './db.js';
import { HttpError, createRouter, sendJson } from './router.js';
import { registerApiRoutes } from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

export function createApp({
  dbPath = process.env.DB_PATH || path.resolve(__dirname, '..', 'data', 'folio.sqlite'),
  adminPassword = process.env.ADMIN_PASSWORD || 'pressroom76',
  sessionSecret = process.env.SESSION_SECRET || 'folio76-local-dev-secret-change-me',
  isProduction = process.env.NODE_ENV === 'production'
} = {}) {
  const db = createDatabase(dbPath);
  const auth = createAuthManager({ adminPassword, sessionSecret, isProduction });
  const router = createRouter();
  registerApiRoutes(router, { db, auth });

  function serveStatic(req, res, pathname) {
    let targetPath = pathname === '/' ? '/index.html' : pathname;
    const resolved = path.resolve(PUBLIC_DIR, '.' + targetPath);

    // Prevent directory traversal
    if (!resolved.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let filePath = resolved;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // Fall back to index.html for unknown non-API frontend paths
      if (!path.extname(targetPath)) {
        filePath = path.join(PUBLIC_DIR, 'index.html');
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const cacheHeader = !isProduction ? 'no-store' : ext === '.html' ? 'no-cache' : 'public, max-age=3600';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheHeader
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  }

  const server = http.createServer(async (req, res) => {
    // Baseline security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

      if (url.pathname.startsWith('/api/')) {
        const matched = await router.handle(req, res, url);
        if (!matched) {
          sendJson(res, 404, { error: 'API endpoint not found.' });
        }
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
      }

      serveStatic(req, res, url.pathname);
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message });
      } else {
        console.error('[Server Error]', err);
        sendJson(res, 500, { error: 'Internal server error.' });
      }
    }
  });

  return { server, db };
}

// Start directly when executed as main module
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  loadEnvFile(path.resolve(__dirname, '..', '.env'));
  const port = Number(process.env.PORT || 3000);
  const { server, db } = createApp();

  server.listen(port, '0.0.0.0', () => {
    console.log(`\n  THE FOLIO '76 — Full-Stack Magazine Portfolio`);
    console.log(`  Local:    http://localhost:${port}`);
    console.log(`  Health:   http://localhost:${port}/api/health`);
    if (!process.env.ADMIN_PASSWORD) {
      console.log(`  Editor:   Default dev passcode is "pressroom76" (set ADMIN_PASSWORD in .env for production)`);
    }
    console.log('');
  });

  const shutdown = (signal) => {
    console.log(`\nReceived ${signal}, shutting down cleanly...`);
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
