import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import http from 'node:http';
import { createConnection } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const launcher = fileURLToPath(new URL('../server.cjs', import.meta.url));

async function temporaryDirectory(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'void-static-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

async function listen(t, server) {
  t.after(() => stop(server));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, host, resolve);
  });
  return server.address().port;
}

function stop(server) {
  if (!server.listening) return;
  return new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
}

async function fixture(t, index = '入口') {
  const directory = await temporaryDirectory(t);
  const root = path.join(directory, 'assets');
  await fs.mkdir(path.join(root, 'nested'), { recursive: true });
  await fs.writeFile(path.join(root, 'index.html'), index);
  await fs.writeFile(path.join(root, 'nested', 'client.js'), 'export {}');
  const { createStaticServer } = await import('../server/static-server.cjs');
  const server = createStaticServer({ root });
  assert.equal(server.listening, false);
  const port = await listen(t, server);
  return { directory, root, server, port };
}

function request(port, target, method = 'GET', headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host, port, path: target, method, headers, agent: false }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('connect', (res, socket) => {
      socket.destroy();
      resolve({ status: res.statusCode, headers: res.headers, body: '' });
    });
    req.on('error', reject);
    req.end();
  });
}

test('GET serves the entry page with byte length and explicit caching and MIME headers', async t => {
  const { port } = await fixture(t);
  const result = await request(port, '/?preview=1');

  assert.equal(result.status, 200);
  assert.equal(result.body, '入口');
  assert.equal(result.headers['content-length'], '6');
  assert.equal(result.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(result.headers['cache-control'], 'no-cache');
  assert.equal(result.headers['x-content-type-options'], 'nosniff');
});

test('GET looks up a nested JS path without the query and decodes the path once', async t => {
  const { port, root } = await fixture(t);
  await fs.writeFile(path.join(root, 'nested', 'literal%23.js'), 'percent');

  const script = await request(port, '/nested%2Fclient.js?ignored=%');
  assert.equal(script.status, 200);
  assert.equal(script.body, 'export {}');
  assert.equal(script.headers['content-length'], '9');
  assert.equal(script.headers['content-type'], 'text/javascript; charset=utf-8');
  const literal = await request(port, '/nested/literal%2523.js');
  assert.equal(literal.status, 200);
  assert.equal(literal.body, 'percent');
});

test('HEAD matches GET status and asset headers with an empty response body', async t => {
  const { port } = await fixture(t);
  const get = await request(port, '/nested/client.js');
  const head = await request(port, '/nested/client.js', 'HEAD');

  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  for (const header of ['content-type', 'content-length', 'cache-control', 'x-content-type-options']) {
    assert.equal(head.headers[header], get.headers[header], header);
  }
  const missing = await request(port, '/missing.js', 'HEAD');
  assert.equal(missing.status, 404);
  assert.equal(missing.body, '');
  assert.equal(missing.headers['content-length'], '9');
});

test('empty CSS assets retain their MIME type and zero byte length', async t => {
  const { port, root } = await fixture(t);
  await fs.writeFile(path.join(root, 'empty.css'), '');

  const result = await request(port, '/empty.css');
  assert.equal(result.status, 200);
  assert.equal(result.headers['content-type'], 'text/css; charset=utf-8');
  assert.equal(result.headers['content-length'], '0');
  assert.equal(result.body, '');
});

test('unchanged GET and HEAD revalidate with weak, strong, list and wildcard conditions', async t => {
  const { port } = await fixture(t);
  const get = await request(port, '/nested/client.js');
  assert.match(get.headers.etag, /^W\/"v1-[!#-~]+"$/);
  assert.equal((await request(port, '/nested/client.js')).headers.etag, get.headers.etag);
  const head = await request(port, '/nested/client.js', 'HEAD');
  assert.equal(head.headers.etag, get.headers.etag);
  for (const method of ['GET', 'HEAD']) {
    for (const condition of [get.headers.etag, get.headers.etag.slice(2),
      `"stale,tag", , ${get.headers.etag},`, '*']) {
      const result = await request(port, '/nested/client.js', method, { 'If-None-Match': condition });
      assert.equal(result.status, 304, `${method}: ${condition}`);
      assert.equal(result.headers.etag, get.headers.etag);
      assert.equal(result.headers['cache-control'], 'no-cache');
      assert.equal(result.headers['x-content-type-options'], 'nosniff');
      assert.ok(Number.isFinite(Date.parse(result.headers.date)));
      assert.equal(result.headers['content-type'], undefined);
      assert.equal(result.headers['content-length'], undefined);
      assert.equal(result.body, '');
    }
  }
});

test('empty CSS can revalidate and stale or malformed conditions still return the full asset', async t => {
  const { port, root } = await fixture(t);
  await fs.writeFile(path.join(root, 'empty.css'), '');
  const empty = await request(port, '/empty.css');
  assert.match(empty.headers.etag, /^W\//);
  for (const method of ['GET', 'HEAD']) {
    const result = await request(port, '/empty.css', method, { 'If-None-Match': empty.headers.etag });
    assert.equal(result.status, 304);
    assert.equal(result.headers['content-type'], undefined);
    assert.equal(result.headers['content-length'], undefined);
    assert.equal(result.body, '');
  }
  const get = await request(port, '/nested/client.js');
  for (const headers of [{ 'If-None-Match': 'W/"stale"' },
    { 'If-None-Match': `${get.headers.etag}, junk` },
    { 'If-Modified-Since': 'Fri, 31 Dec 9999 23:59:59 GMT' }]) {
    const result = await request(port, '/nested/client.js', 'GET', headers);
    assert.equal(result.status, 200);
    assert.equal(result.body, 'export {}');
    assert.equal(result.headers['content-length'], '9');
    assert.equal(result.headers.etag, get.headers.etag);
  }
});

test('wildcard conditions cannot bypass method, path, existence or directory checks', async t => {
  const { directory, root, port } = await fixture(t);
  const outside = path.join(directory, 'outside');
  await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, 'client.js'), 'outside');
  await fs.symlink(outside, path.join(root, 'outside-link'), process.platform === 'win32' ? 'junction' : 'dir');
  for (const [target, status] of [['/%C3%28', 400], ['/%2e%2e/outside/client.js', 403],
    ['/outside-link/client.js', 403], ['/missing.js', 404], ['/nested', 404]]) {
    for (const method of ['GET', 'HEAD']) {
      assert.equal((await request(port, target, method, { 'If-None-Match': '*' })).status, status, target);
    }
  }
  const post = await request(port, '/', 'POST', { 'If-None-Match': '*' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
});

// Forward real descriptor IO; override only metadata or the failure under test.
function wrapDescriptors(t, filename, decorate) {
  const open = fs.open;
  t.mock.method(fs, 'open', async (openedPath, ...args) => {
    const file = await open(openedPath, ...args);
    if (openedPath !== filename) return file;
    return decorate(file);
  });
}

test('same-length rewrites invalidate on descriptor mtime and ctime without timestamp sleeps', async t => {
  const { port, root } = await fixture(t);
  const filename = await fs.realpath(path.join(root, 'nested', 'client.js'));
  const metadata = await fs.stat(filename);
  const stat = fs.stat;
  // Freeze only the pre-open snapshot so descriptor metadata must drive invalidation.
  t.mock.method(fs, 'stat', async (checkedPath, ...args) => {
    const current = await stat(checkedPath, ...args);
    return checkedPath === filename ? metadata : current;
  });
  let mtimeMs = 1000.125;
  let ctimeMs = 2000.25;
  wrapDescriptors(t, filename, file => ({
    stat: async () => ({ ...metadata, mtimeMs, ctimeMs }),
    createReadStream: options => file.createReadStream(options),
    close: () => file.close(),
  }));
  let previous = await request(port, '/nested/client.js');
  assert.match(previous.headers.etag, /^W\//);
  for (const [body, field] of [['export []', 'mtime'], ['export 42', 'ctime']]) {
    await fs.writeFile(filename, body);
    if (field === 'mtime') mtimeMs += 0.125;
    else ctimeMs += 0.125;
    const result = await request(port, '/nested/client.js', 'GET', { 'If-None-Match': previous.headers.etag });
    assert.equal(result.status, 200, field);
    assert.equal(result.body, body);
    assert.equal(result.headers['content-length'], '9');
    assert.notEqual(result.headers.etag, previous.headers.etag, field);
    previous = result;
  }
});

test('conditional GET and HEAD close opened descriptors without creating a read stream', async t => {
  const { port, root } = await fixture(t);
  const filename = await fs.realpath(path.join(root, 'nested', 'client.js'));
  for (const method of ['GET', 'HEAD']) {
    let closed;
    let streams = 0;
    const closure = new Promise(resolve => { closed = resolve; });
    const files = [];
    wrapDescriptors(t, filename, file => {
      files.push(file);
      return {
        stat: () => file.stat(),
        createReadStream: options => { streams += 1; return file.createReadStream(options); },
        close: async () => { await file.close(); closed(); },
      };
    });
    const result = await request(port, '/nested/client.js', method, { 'If-None-Match': '*' });
    assert.equal(result.status, 304);
    await closure;
    assert.equal(streams, 0);
    assert.equal(files.length, 1);
    assert.equal(files[0].fd, -1);
    t.mock.restoreAll();
  }
});

test('conditional requests retain sanitized open and descriptor-stat failures and close resources', async t => {
  const { port, root } = await fixture(t);
  const filename = await fs.realpath(path.join(root, 'nested', 'client.js'));
  for (const failure of ['open', 'stat']) {
    const files = [];
    const open = fs.open;
    t.mock.method(fs, 'open', async (openedPath, ...args) => {
      if (openedPath !== filename) return open(openedPath, ...args);
      if (failure === 'open') throw new Error(`Failed open ${filename}`);
      const file = await open(openedPath, ...args);
      files.push(file);
      return {
        stat: async () => { throw new Error(`Failed stat ${filename}`); },
        createReadStream: options => file.createReadStream(options),
        close: () => file.close(),
      };
    });
    for (const method of ['GET', 'HEAD']) {
      const result = await request(port, '/nested/client.js', method, { 'If-None-Match': '*' });
      assert.equal(result.status, 500, `${failure}: ${method}`);
      assert.equal(result.body, method === 'HEAD' ? '' : 'Internal Server Error');
      assert.equal(result.headers.etag, undefined);
      assert.equal((await request(port, '/')).status, 200);
    }
    assert.equal(files.length, failure === 'stat' ? 2 : 0);
    assert.ok(files.every(file => file.fd === -1));
    t.mock.restoreAll();
  }
});

test('unsupported methods return 405 and advertise the two supported methods', async t => {
  const { port } = await fixture(t);

  for (const [method, target] of [['POST', '/'], ['OPTIONS', '*'], ['CONNECT', '127.0.0.1:80']]) {
    const result = await request(port, target, method);
    assert.equal(result.status, 405, method);
    assert.equal(result.headers.allow, 'GET, HEAD', method);
  }
});

test('a rejected CONNECT peer cannot keep server shutdown pending after receiving the response', async t => {
  const { server, port } = await fixture(t);
  const peer = createConnection({ host, port, allowHalfOpen: true });
  try {
    let response = '';
    peer.setEncoding('ascii').on('data', chunk => { response += chunk; });
    const responseEnded = once(peer, 'end', { signal: AbortSignal.timeout(5000) });
    peer.write('CONNECT 127.0.0.1:80 HTTP/1.1\r\nHost: 127.0.0.1:80\r\n\r\n');
    await responseEnded;

    assert.match(response, /^HTTP\/1\.1 405 Method Not Allowed\r\n/);
    assert.match(response, /\r\nAllow: GET, HEAD\r\n/);
    assert.ok(response.endsWith('\r\n\r\n'));
    assert.equal(peer.writable, true);
    const closed = once(server, 'close', { signal: AbortSignal.timeout(1000) });
    server.close();
    await assert.doesNotReject(closed, 'server should close while the client socket stays half-open');
  } finally {
    peer.destroy();
  }
});

test('invalid request targets and malformed or forbidden path characters return 400', async t => {
  const { port } = await fixture(t);

  for (const target of ['/%C3%28', '/a%00b', '/nested%5Cclient.js', '//nested/client.js',
    '/index.html#fragment', 'http://localhost/index.html']) {
    assert.equal((await request(port, target)).status, 400, target);
  }
});

test('encoded dot segments cannot escape the asset root', async t => {
  const { directory, port } = await fixture(t);
  const sibling = path.join(directory, 'assets-other');
  await fs.mkdir(sibling);
  await fs.writeFile(path.join(sibling, 'page.html'), 'outside fixture');

  assert.equal((await request(port, '/%2e%2e%2fassets-other/page.html')).status, 403);
});

test('directory links may resolve within the root while links outside return 403', async t => {
  const { directory, root, port } = await fixture(t);
  const outside = path.join(directory, 'assets-other');
  await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, 'client.js'), 'outside fixture');
  const linkType = process.platform === 'win32' ? 'junction' : 'dir';
  await fs.symlink(path.join(root, 'nested'), path.join(root, 'inside-link'), linkType);
  await fs.symlink(outside, path.join(root, 'outside-link'), linkType);

  const inside = await request(port, '/inside-link/client.js');
  assert.equal(inside.status, 200);
  assert.equal(inside.body, 'export {}');
  assert.equal((await request(port, '/outside-link/client.js')).status, 403);
});

test('missing assets and directory targets return 404', async t => {
  const { port } = await fixture(t);

  for (const target of ['/missing.js', '/nested', '/nested/client.js/extra']) {
    assert.equal((await request(port, target)).status, 404, target);
  }
});

test('unexpected asset open failures return 500 without exposing filesystem details', async t => {
  const { root, port } = await fixture(t);
  const failingPath = await fs.realpath(path.join(root, 'nested', 'client.js'));
  const open = fs.open;
  t.mock.method(fs, 'open', async (filename, ...args) => {
    if (filename === failingPath) {
      throw Object.assign(new Error(`Unexpected I/O error opening ${filename}`), { code: 'EIO' });
    }
    return open(filename, ...args);
  });

  const failure = await request(port, '/nested/client.js');
  assert.equal(failure.status, 500);
  assert.equal(failure.body, 'Internal Server Error');
  assert.equal((await request(port, '/nested/client.js', 'HEAD')).status, 500);
  assert.equal((await request(port, '/')).status, 200);
});

test('a client can abort a large response and request another asset', async t => {
  const { root, port } = await fixture(t);
  const large = path.join(root, 'large.bin');
  const file = await fs.open(large, 'w');
  try {
    await file.truncate(8 * 1024 * 1024);
  } finally {
    await file.close();
  }

  const interrupted = await new Promise((resolve, reject) => {
    const req = http.get({ host, port, path: '/large.bin', agent: false }, res => {
      res.once('data', () => res.destroy());
      res.once('close', () => resolve(res));
    });
    req.on('error', reject);
  });
  assert.equal(interrupted.statusCode, 200);
  assert.equal(interrupted.headers['content-type'], 'application/octet-stream');
  assert.equal(interrupted.complete, false);
  assert.equal((await request(port, '/')).status, 200);
});

test('two servers use separate roots and can shut down independently', async t => {
  const first = await fixture(t, 'first');
  const second = await fixture(t, 'second');

  assert.notEqual(first.port, second.port);
  const results = await Promise.all([request(first.port, '/'), request(second.port, '/')]);
  assert.deepEqual(results.map(result => result.body), ['first', 'second']);
  await stop(first.server);
  assert.equal(first.server.listening, false);
  assert.equal((await request(second.port, '/')).body, 'second');
  await stop(second.server);
  assert.equal(second.server.listening, false);
});

async function launcherPreload(t) {
  const directory = await temporaryDirectory(t);
  const preload = path.join(directory, 'listen.cjs');
  await fs.writeFile(preload, `
    const { Server } = require('node:http');
    const listen = Server.prototype.listen;
    Server.prototype.listen = function (...args) {
      const options = typeof args[0] === 'object' ? args[0] : { port: args[0], host: args[1] };
      if (process.env.VOID_TEST_IMPORT) throw new Error('Import attempted to listen');
      if (Number(options.port) === 4177) {
        if (process.env.PORT !== undefined) throw new Error('Unexpected default listener');
        console.log('Requested loopback port', options.host, options.port);
        args[0] = typeof args[0] === 'object' ? { ...options, port: 0 } : 0;
      }
      return listen.apply(this, args);
    };
  `);
  return preload;
}

function launcherEnvironment(port) {
  const env = { ...process.env };
  delete env.PORT;
  delete env.VOID_TEST_IMPORT;
  if (port !== undefined) env.PORT = port;
  return env;
}

async function launch(t, port, preload) {
  const child = spawn(process.execPath, ['--require', preload, launcher], {
    cwd: os.tmpdir(),
    env: launcherEnvironment(port),
    timeout: 10000,
    windowsHide: true,
  });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill();
    await closed;
  });
  let stderr = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  let stdout = '';
  for await (const chunk of child.stdout.setEncoding('utf8')) {
    stdout += chunk;
    const match = stdout.match(/http:\/\/127\.0\.0\.1:(\d+)\/?\r?\n/);
    if (match) return { port: Number(match[1]), stdout };
  }
  assert.fail(`Launcher did not report a bound URL. Output: ${stdout}${stderr}`);
}

test('launch defaults to loopback port 4177 and reports the address actually bound', async t => {
  const preload = await launcherPreload(t);
  const result = await launch(t, undefined, preload);

  assert.match(result.stdout, /Requested loopback port 127\.0\.0\.1 4177/);
  assert.ok(result.port > 0 && result.port !== 4177);
  const page = await request(result.port, '/');
  assert.equal(page.status, 200);
  assert.match(page.body, /VOID PROTOCOL/i);
});

test('PORT=0 binds a loopback listener and the reported URL serves the game', async t => {
  const preload = await launcherPreload(t);
  const result = await launch(t, '0', preload);

  assert.ok(result.port > 0);
  assert.equal((await request(result.port, '/game.js')).status, 200);
});

test('invalid PORT values exit with a concise configuration error', async t => {
  const preload = await launcherPreload(t);
  for (const value of ['', '-1', '3.5', '65536', '1e3', ' 9 ', '9\n']) {
    const result = spawnSync(process.execPath, ['--require', preload, launcher], {
      env: launcherEnvironment(value), encoding: 'utf8', timeout: 5000, windowsHide: true,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1, JSON.stringify(value));
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^.+PORT[^\r\n]+\r?\n$/);
  }
});

test('an occupied configured port exits nonzero without reporting startup success', async t => {
  const port = await listen(t, http.createServer());
  const preload = await launcherPreload(t);
  const result = spawnSync(process.execPath, ['--require', preload, launcher], {
    env: launcherEnvironment(String(port)), encoding: 'utf8', timeout: 5000, windowsHide: true,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^[^\r\n]*EADDRINUSE[^\r\n]*\r?\n$/);
});

test('importing the launcher and server factory does not start a listener', async t => {
  const preload = await launcherPreload(t);
  const result = spawnSync(process.execPath, ['--require', preload, '-e',
    'require(process.argv[1]); require(process.argv[2]);', launcher,
    path.resolve(path.dirname(launcher), 'server/static-server.cjs')], {
    env: { ...launcherEnvironment(undefined), VOID_TEST_IMPORT: '1' },
    encoding: 'utf8', timeout: 5000, windowsHide: true,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
});
