const fs = require('node:fs/promises');
const path = require('node:path');

function contains(root, filename) {
  const relative = path.relative(root, filename);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

async function resolveAssetPath(root, target) {
  if (!target.startsWith('/') || target.includes('#')) return { status: 400 };

  let pathname;
  try {
    pathname = decodeURIComponent(target.split('?', 1)[0]);
  } catch {
    return { status: 400 };
  }

  if (pathname.startsWith('//') || /[\x00-\x1f\x7f\\]/.test(pathname)) return { status: 400 };
  if (process.platform === 'win32' && /[<>:"|?*]/.test(pathname)) return { status: 400 };

  const filename = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!contains(root, filename)) return { status: 403 };

  const realRoot = await fs.realpath(root);
  const realFilename = await fs.realpath(filename);
  if (!contains(realRoot, realFilename)) return { status: 403 };

  return { filename: realFilename, extension: path.extname(filename).toLowerCase() };
}

module.exports = { resolveAssetPath };
