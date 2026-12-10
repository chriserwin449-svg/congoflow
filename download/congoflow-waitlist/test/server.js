#!/usr/bin/env node
// Serveur de test local : le MÊME routeur que la production (lib/router.js),
// sans aucune configuration. lib/store.js garde les inscriptions en mémoire.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const router = require('../lib/router');

if (!process.env.ADMIN_ACCESS_CODE) { console.warn('[test] ADMIN_ACCESS_CODE absente → code admin par défaut 1010'); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' };

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname.replace(/\/$/, '') || '/';
  // API : tout passe par le routeur unique (exactement comme sur Vercel)
  if (p === '/api' || p.startsWith('/api/')) {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 16384) req.destroy(); });
    req.on('end', async () => {
      let parsed = {};
      try { parsed = body && req.headers['content-type']?.includes('json') ? JSON.parse(body) : {}; } catch (e) { parsed = {}; }
      const query = Object.fromEntries(u.searchParams);
      const fakeReq = { method: req.method, headers: req.headers, body: parsed, query, url: req.url };
      const fakeRes = {
        statusCode: 200, headers: {},
        setHeader(k, v) { this.headers[k] = v; },
        status(c) { this.statusCode = c; return this; },
        json(o) { res.writeHead(this.statusCode, this.headers); res.end(JSON.stringify(o)); },
        send(s) { res.writeHead(this.statusCode, this.headers); res.end(s); },
      };
      try { await router(fakeReq, fakeRes); }
      catch (e) { console.error('[handler]', p, e); res.writeHead(500); res.end('{}'); }
    });
    return;
  }
  // statiques (avec URLs propres : /decouvrir → decouvrir.html, comme Vercel)
  let file = path.join(__dirname, '..', 'public', p === '/' ? 'index.html' : p);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if ((!fs.existsSync(file) || !fs.statSync(file).isFile()) && !path.extname(p)) {
    file = path.join(__dirname, '..', 'public', p + '.html');
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('404'); return; }
  const ext = path.extname(file);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

server.listen(8788, () => console.log('serveur test : http://localhost:8788 (stockage mémoire)'));
