import {stat} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {listJavaScriptFiles, validateModuleGraph} from './module-graph.mjs';

// An optional root supports isolated validation fixtures. Defaults to this repo,
// regardless of the caller's working directory.
const root = path.resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)));
try {
 const groups = await Promise.all(['dist', 'server', 'scripts'].map(directory => listJavaScriptFiles(path.join(root, directory))));
 const files = groups.flat();
 const entry = path.join(root, 'server.cjs');
 try { if ((await stat(entry)).isFile()) files.push(entry); }
 catch (error) { if (error.code !== 'ENOENT') throw error; }
 for (const filename of files) {
  const result = spawnSync(process.execPath, ['--check', filename], {encoding:'utf8'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Syntax check failed: ${path.relative(root, filename)}\n${result.stderr || result.stdout}`);
 }
 const {modules} = await validateModuleGraph(root);
 console.log(`Validated ${files.length} JavaScript files; ${modules.size} browser modules; imports, cycles, layer boundaries and HTML assets OK.`);
} catch (error) {
 console.error(error.message);
 process.exitCode = 1;
}
