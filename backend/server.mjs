import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { products, site } from '../frontend/products.mjs';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};

function json(req, res, status, value) {
  res.writeHead(status, { 'Content-Type': types['.json'], 'Cache-Control': 'no-store' });
  res.end(req.method === 'HEAD' ? undefined : JSON.stringify(value));
}

function serveFile(req, res, file, { status = 200, size } = {}) {
  res.writeHead(status, {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Cache-Control': file.includes(`${sep}assets${sep}`) ? 'public, max-age=3600' : 'no-cache',
    ...(size === undefined ? {} : { 'Content-Length': size }),
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file);
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

export async function handleRequest(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' https://www.googletagmanager.com https://*.google-analytics.com; style-src 'self'; script-src 'self' 'sha256-jYHg7tXSuuVUqjy+JeRT8vyG97+Spkw5IFHdQEBbmrw=' https://www.googletagmanager.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return json(req, res, 405, { error: 'Method not allowed' });
  }

  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return json(req, res, 400, { error: 'Invalid URL' });
  }
  if (/[\\:\u0000-\u001f]/u.test(path)) return json(req, res, 400, { error: 'Invalid URL' });
  const route = path.replace(/\/+$/, '') || '/';

  if (route === '/health' || route === '/api/health') return json(req, res, 200, { status: 'ok' });
  if (route === '/api/apps') return json(req, res, 200, { apps: products });
  if (route === '/api/company') return json(req, res, 200, { company: site });
  if (route.startsWith('/api/')) {
    const product = products.find(({ slug }) => route === `/api/apps/${slug}`);
    return product ? json(req, res, 200, { app: product }) : json(req, res, 404, { error: 'Not found' });
  }

  const file = resolve(root, `.${extname(route) ? route : route + '/index.html'}`);
  if (file.startsWith(root + sep)) {
    try {
      const info = await stat(file);
      if (info.isFile()) return serveFile(req, res, file, { size: info.size });
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') {
        return json(req, res, 500, { error: 'Unable to read the requested page' });
      }
    }
  }
  return serveFile(req, res, join(root, '404.html'), { status: 404 });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await stat(join(root, 'index.html'));
  } catch {
    console.error('The website build is missing. Run npm run build first.');
    process.exit(1);
  }
  const server = createServer(handleRequest);
  server.listen(port, host, () => console.log(`Qarehub is available at http://${host}:${server.address().port}`));
}
