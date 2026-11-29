// serve.ts — minimal static HTTP server for game/ on port 8080
// Written from scratch using Node standard library only.
// Resolves all paths from this file's own location.

import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const gameRoot   = join(__dirname, 'game');
const PORT       = 8080;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png':  'image/png',
  '.json': 'application/json',
  '.ts':   'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.ttf':  'font/ttf',
  '.woff2':'font/woff2',
};

function serve(req: IncomingMessage, res: ServerResponse): void {
  const url  = new URL(req.url || '/', `http://localhost:${PORT}`);
  let   path = url.pathname;

  // Serve index.html for /
  if (path === '/') path = '/index.html';

  const filePath = join(gameRoot, path);

  // Security: reject paths outside gameRoot
  if (!filePath.startsWith(gameRoot)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    // Try index.html inside directory
    const idx = join(filePath, 'index.html');
    if (existsSync(idx)) {
      const data = readFileSync(idx);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
      return;
    }
    res.writeHead(404);
    res.end('Not found: ' + path);
    return;
  }

  try {
    const data = readFileSync(filePath);
    const ext  = extname(filePath).toLowerCase();
    const ct   = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': ct,
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch (err) {
    res.writeHead(500);
    res.end('Server error');
  }
}

const server = createServer(serve);
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Ember Clash dev server: http://localhost:${PORT}/`);
  console.log('Serving from:', gameRoot);
});
