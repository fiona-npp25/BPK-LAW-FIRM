// รันทดสอบในเครื่อง: node test/server.mjs แล้วเปิด http://localhost:8888
import http from 'node:http';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { BlobsServer } from '@netlify/blobs/server';
const blobs = new BlobsServer({ directory: await mkdtemp(path.join(tmpdir(), 'bpk-')), token: 't', port: 8971 });
await blobs.start();
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: 'http://localhost:8971', uncachedEdgeURL: 'http://localhost:8971', token: 't', siteID: 's' })).toString('base64');
process.env.PASSWORD_LAW001 ||= 'test-one';
process.env.PASSWORD_LAW002 ||= 'test-two';
const { default: api } = await import('../netlify/functions/api.mjs');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await api(new Request('http://' + req.headers.host + req.url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
  }
  const p = req.url.split('?')[0].replace(/^\/$/, '/index.html');
  try { const f = await readFile(path.join('app', path.normalize(p))); res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(f); }
  catch { res.writeHead(404); res.end(); }
}).listen(8888);
