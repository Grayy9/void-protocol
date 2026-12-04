import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const checker = fileURLToPath(new URL('../scripts/check.mjs', import.meta.url));
async function fixture(t, files) {
 const root = await mkdtemp(path.join(tmpdir(), 'void-modules-'));
 t.after(() => rm(root, {recursive:true, force:true}));
 const all = {'package.json':'{"type":"module"}', 'dist/index.html':'<script type="module" src="game.js"></script>', 'dist/game.js':'', ...files};
 for (const [name, source] of Object.entries(all)) {
  const filename = path.join(root, name);
  await mkdir(path.dirname(filename), {recursive:true});
  await writeFile(filename, source);
 }
 return root;
}
const graph = async root => (await import('../scripts/module-graph.mjs')).validateModuleGraph(root);

test('module graph validates a nested DAG with aliases and named re-exports', async t => {
 const root = await fixture(t, {
  'dist/game.js':"import {renamed as local} from './nested/bridge.js';\nconsole.log(local);",
  'dist/nested/bridge.js':"export {value as renamed} from './value.js';",
  'dist/nested/value.js':'export const value = 7;',
 });
 await graph(root);
});

test('module graph reports the importer and missing module reference', async t => {
 const root = await fixture(t, {'dist/game.js':"import {missing} from './nested/missing.js';"});
 await assert.rejects(() => graph(root), /dist\/game\.js.*\.\/nested\/missing\.js.*missing/i);
});

test('module graph rejects an absent named binding even when the local alias exists', async t => {
 const root = await fixture(t, {
  'dist/game.js':"import {missing as existing} from './values.js';",
  'dist/values.js':'export const existing = 1;',
 });
 await assert.rejects(() => graph(root), /game\.js.*missing.*values\.js/);
});

test('module graph validates named re-export bindings', async t => {
 const root = await fixture(t, {
  'dist/game.js':"import {value} from './bridge.js';",
  'dist/bridge.js':"export {missing as value} from './values.js';",
  'dist/values.js':'export const other = 1;',
 });
 await assert.rejects(() => graph(root), /bridge\.js.*missing.*values\.js/);
});

test('module graph diagnoses the complete dependency cycle', async t => {
 const root = await fixture(t, {
  'dist/game.js':"import {a} from './a.js';",
  'dist/a.js':"import {b} from './b.js';\nexport const a = 1;",
  'dist/b.js':"import {a} from './a.js';\nexport const b = 2;",
 });
 await assert.rejects(() => graph(root), /cycle.*dist\/a\.js.*dist\/b\.js.*dist\/a\.js/i);
});

for (const [name, files, diagnostic] of [
 ['browser to server', {'dist/game.js':"import {secret} from '../server/secret.js';", 'server/secret.js':'export const secret = 1;'}, /game\.js.*server.*boundary/i],
 ['server to browser', {'server/handler.cjs':"const game = require('../dist/game.js');"}, /handler\.cjs.*dist\/game\.js.*boundary/i],
 ['domain to presentation', {'dist/combat.js':"import {draw} from './presentation/draw.js';", 'dist/presentation/draw.js':'export function draw() {}'}, /combat\.js.*presentation.*boundary/i],
 ['presentation to platform', {'dist/presentation/draw.js':"import {setting} from '../platform/setting.js';", 'dist/platform/setting.js':'export const setting = 1;'}, /presentation\/draw\.js.*platform.*boundary/i],
 ['platform to domain', {'dist/platform/setting.js':"import {value} from '../combat.js';", 'dist/combat.js':'export const value = 1;'}, /platform\/setting\.js.*combat.*boundary/i],
 ['helper to composition', {'dist/helper.js':"import {game} from './game.js';"}, /helper\.js.*game\.js.*boundary/i],
 ['browser builtin', {'dist/game.js':"import {readFile} from 'node:fs';"}, /game\.js.*node:fs.*browser/i],
]) test('module graph rejects ' + name + ' dependency', async t => {
 const root = await fixture(t, files);
 await assert.rejects(() => graph(root), diagnostic);
});

for (const source of [
 "import * as namespace from './values.js';",
 "import value from './values.js';",
 "import './values.js';",
 "import {\n value\n} from './values.js';",
 "const load = () => import('./values.js');",
 "const load = `${import('./values.js')}`;",
 "export * from './values.js';",
 'export default 1;',
 'export const first = 1, second = 2;',
]) test('module graph explicitly rejects unsupported ESM: ' + source.replaceAll('\n', ' '), async t => {
 const root = await fixture(t, {'dist/game.js':source, 'dist/values.js':'export const value = 1;'});
 await assert.rejects(() => graph(root), /game\.js.*unsupported.*(import|export)/i);
});

test('module graph ignores module words in comments, strings and template text', async t => {
 const root = await fixture(t, {'dist/game.js':`// import fake from 'missing';\n/* export default */\nconst a = "import('missing')";\nconst b = \`export default \${a}\`;`});
 await graph(root);
});

test('module graph reports missing HTML assets', async t => {
 const root = await fixture(t, {'dist/index.html':'<link rel="stylesheet" href="nested/missing.css"><script type="module" src="game.js"></script>'});
 await assert.rejects(() => graph(root), /index\.html.*nested\/missing\.css.*missing/i);
});

test('recursive checker validates nested published, server and script files', async t => {
 const root = await fixture(t, {
  'dist/game.js':"import {value} from './nested/value.js';",
  'dist/nested/value.js':'export const value = 1;',
  'server/deep/handler.cjs':'module.exports = {};',
  'scripts/deep/helper.mjs':'export const ready = true;',
  'server.cjs':'require("node:http");',
 });
 const result = spawnSync(process.execPath, [checker, root], {encoding:'utf8'});
 assert.equal(result.status, 0, result.stderr);
 assert.match(result.stdout, /5 JavaScript files.*2 browser modules/);
});

for (const filename of ['dist/nested/broken.js', 'server/deep/broken.cjs', 'scripts/deep/broken.mjs', 'server.cjs']) {
 test('recursive checker returns helpful syntax failure for ' + filename, async t => {
  const root = await fixture(t, {[filename]:'const broken = ;'});
  const result = spawnSync(process.execPath, [checker, root], {encoding:'utf8'});
  assert.equal(result.status, 1);
  assert.match(result.stderr, /syntax/i);
  assert.ok(result.stderr.replaceAll('\\', '/').includes(filename), result.stderr);
  assert.match(result.stderr, /Unexpected token/);
 });
}

test('recursive checker returns a nonzero exit for graph failure', async t => {
 const root = await fixture(t, {'dist/game.js':"import {missing} from './absent.js';"});
 const result = spawnSync(process.execPath, [checker, root], {encoding:'utf8'});
 assert.equal(result.status, 1);
 assert.match(result.stderr, /game\.js.*absent\.js/);
});

for (const [name, declaration] of [
 ['static missing import', "import {missing} from './absent.js';"],
 ['unsupported dynamic import', "const load = () => import('./absent.js');"],
]) test('division after an object cannot hide ' + name + ' from the graph or CLI', async t => {
 const root = await fixture(t, {'dist/game.js':`const n = {valueOf: () => 10} / 2;\n${declaration}`});
 const result = spawnSync(process.execPath, [checker, root], {encoding:'utf8'});
 assert.equal(result.status, 1, result.stdout);
 assert.match(result.stderr, /dist\/game\.js:1:.*ambiguous slash/i);
 await assert.rejects(() => graph(root), /dist\/game\.js:1:.*ambiguous slash/i);
});

test('module graph explicitly diagnoses slash ambiguity after a statement block', async t => {
 const root = await fixture(t, {'dist/game.js':"if (true) {} /import/.test('text');"});
 await assert.rejects(() => graph(root), /game\.js:1:.*ambiguous slash/i);
});

test('division after quoted operator text cannot shield a following missing import', async t => {
 const root = await fixture(t, {'dist/game.js':"const n = '=' / 2;\nimport {missing} from './absent.js';"});
 const result = spawnSync(process.execPath, [checker, root], {encoding:'utf8'});
 assert.equal(result.status, 1, result.stdout);
 assert.match(result.stderr, /game\.js.*absent\.js.*missing/i);
 await assert.rejects(() => graph(root), /game\.js.*absent\.js.*missing/i);
});

test('module graph still ignores regular expression text and comments after closing braces', async t => {
 const root = await fixture(t, {'dist/game.js':"const pattern = /\\b(import|export)\\b/;\nconst n = ({valueOf: () => 10}) / 2;\nconst value = {}; /* import {bad} from './missing.js'; */\nconst text = 'export default'; // import('./missing.js')"});
 await graph(root);
 const result = spawnSync(process.execPath, [checker, root], {encoding:'utf8'});
 assert.equal(result.status, 0, result.stderr);
});

test('shared VM fixture resolves requested names and aliases without namespace leaks', async t => {
 const root = await fixture(t, {'dist/values.js':'export const requested = 7;\nexport const hidden = 8;'});
 const {loadNamedImports} = await import('./game-runtime.js');
 const values = await loadNamedImports("import {requested as local} from './values.js';\n", pathToFileURL(path.join(root, 'dist/game.js')));
 assert.deepEqual(Object.keys(values), ['local']);
 assert.equal(values.local, 7);
});

test('shared VM fixture does not synthesize missing named bindings', async t => {
 const root = await fixture(t, {'dist/values.js':'export const other = 1;'});
 const {loadNamedImports} = await import('./game-runtime.js');
 await assert.rejects(() => loadNamedImports("import {missing} from './values.js';\n", pathToFileURL(path.join(root, 'dist/game.js'))), /missing.*values\.js/);
});

test('actual non-entry browser modules import natively without browser globals', async () => {
 const {listJavaScriptFiles} = await import('../scripts/module-graph.mjs');
 const root = fileURLToPath(new URL('..', import.meta.url));
 const modules = (await listJavaScriptFiles(path.join(root, 'dist'))).filter(file => file !== path.join(root, 'dist/game.js'));
 assert.ok(modules.some(file => file.endsWith(path.join('presentation', 'world.js'))));
 for (const filename of modules) await import(pathToFileURL(filename));
});
