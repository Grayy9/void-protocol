const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { resolveAssetPath } = require('./asset-path.cjs');
const { assetEntityTag, matchesIfNoneMatch } = require('./asset-validators.cjs');

const allowedMethods = 'GET, HEAD';
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

function sendStatus(res, status) {
  const body = http.STATUS_CODES[status];
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function serveAsset(root, req, res) {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', allowedMethods);
    return sendStatus(res, 405);
  }

  let file;
  try {
    const asset = await resolveAssetPath(root, req.url);
    if (asset.status) return sendStatus(res, asset.status);

    // Check the file type before opening so special files cannot block the request.
    const metadata = await fs.stat(asset.filename);
    if (!metadata.isFile()) return sendStatus(res, 404);
    if (res.destroyed) return;

    file = await fs.open(asset.filename, 'r');
    const descriptorMetadata = await file.stat();
    if (res.destroyed) return;

    const { size } = descriptorMetadata;
    const etag = assetEntityTag(descriptorMetadata);
    res.setHeader('ETag', etag);
    if (matchesIfNoneMatch(req.headers['if-none-match'], etag)) {
      res.writeHead(304);
      return res.end();
    }

    res.writeHead(200, {
      'Content-Type': contentTypes[asset.extension] || 'application/octet-stream',
      'Content-Length': size,
    });
    if (req.method === 'HEAD' || size === 0) return res.end();

    await pipeline(file.createReadStream({ end: size - 1 }), res);
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) return res.destroy();
    const missing = error.code === 'ENOENT' || error.code === 'ENOTDIR';
    sendStatus(res, missing ? 404 : 500);
  } finally {
    await file?.close().catch(() => {});
  }
}

function createStaticServer({ root }) {
  const absoluteRoot = path.resolve(root);
  const server = http.createServer((req, res) => serveAsset(absoluteRoot, req, res));

  // Node delivers CONNECT separately from ordinary HTTP requests.
  server.on('connect', (_req, socket) => {
    socket.on('error', () => socket.destroy());
    const response = `HTTP/1.1 405 Method Not Allowed\r\nAllow: ${allowedMethods}\r\n` +
      'Connection: close\r\nContent-Length: 0\r\n\r\n';
    socket.end(response, () => socket.destroy());
  });
  return server;
}

module.exports = { createStaticServer };
