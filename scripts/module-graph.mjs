import {readdir, readFile, stat} from 'node:fs/promises';
import path from 'node:path';

const portable = filename => filename.split(path.sep).join('/');
const within = (root, filename) => filename === root || filename.startsWith(root + path.sep);

export async function listJavaScriptFiles(directory) {
 let entries;
 try { entries = await readdir(directory, {withFileTypes:true}); }
 catch (error) { if (error.code === 'ENOENT') return []; throw error; }
 const files = [];
 for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
  const filename = path.join(directory, entry.name);
  if (entry.isDirectory()) files.push(...await listJavaScriptFiles(filename));
  else if (entry.isFile() && /\.(?:js|cjs|mjs)$/.test(entry.name)) files.push(filename);
 }
 return files;
}

// A small lexical scan, not a JavaScript parser. Node --check owns syntax checking.
// Keep literals/comments out of module matching; scan ${...} as executable code.
function tokens(source, filename) {
 const out = [];
 let i = 0;
 const push = (value, start, kind = 'code') => out.push({value, start, end:i, kind});
 function code(interpolation = false) {
  let depth = 0;
  while (i < source.length) {
   const start = i, ch = source[i];
   if (/\s/.test(ch)) { i++; continue; }
   if (source.startsWith('//', i)) { while (i < source.length && source[i] !== '\n') i++; continue; }
   if (source.startsWith('/*', i)) { const end = source.indexOf('*/', i + 2); i = end < 0 ? source.length : end + 2; continue; }
   if (ch === '"' || ch === "'") {
    i++;
    while (i < source.length && source[i] !== ch) { if (source[i] === '\\') i++; i++; }
    i++; push(source.slice(start + 1, i - 1), start, 'string'); continue;
   }
   if (ch === '`') {
    i++;
    while (i < source.length) {
     if (source[i] === '\\') { i += 2; continue; }
     if (source[i] === '`') { i++; break; }
     if (source.startsWith('${', i)) { i += 2; code(true); }
     else i++;
    }
    push('template', start, 'literal'); continue;
   }
   // A closing brace may end an object expression (division follows) or a
   // statement block (a regexp may follow). Never skip source by guessing here.
   const previous = out.at(-1);
   if (ch === '/' && previous?.kind === 'code' && previous.value === '}') {
    const line = source.slice(0, start).split('\n').length;
    throw new Error(`${filename}:${line}: unsupported ambiguous slash after }; parenthesize object division or use an explicit statement before a regexp`);
   }
   // The repository's regexp literals appear at these expression starts.
   if (ch === '/' && (!previous || previous.kind === 'code' && /^(?:[=(,:;!&|?{\[]|return|throw)$/.test(previous.value))) {
    i++; let bracket = false;
    while (i < source.length) {
     if (source[i] === '\\') { i += 2; continue; }
     if (source[i] === '[') bracket = true;
     if (source[i] === ']') bracket = false;
     if (source[i++] === '/' && !bracket) break;
    }
    while (/[a-z]/i.test(source[i] ?? '') && i < source.length) i++;
    push('regexp', start, 'literal'); continue;
   }
   if (/[A-Za-z_$]/.test(ch)) {
    i++; while (i < source.length && /[\w$]/.test(source[i])) i++;
    push(source.slice(start, i), start); continue;
   }
   i++;
   if (interpolation && ch === '}' && depth === 0) return;
   if (ch === '{') depth++;
   if (ch === '}') depth--;
   push(ch, start);
  }
 }
 code();
 return out;
}

export function readModuleSyntax(source, filename) {
 const scanned = tokens(source, filename), imports = [], exports = new Map();
 const unsupported = (token, kind) => {
  const line = source.slice(0, token.start).split('\n').length;
  throw new Error(`${filename}:${line}: unsupported ${kind} syntax; use one-line named imports/re-exports and single named declarations`);
 };
 function bindings(text, token) {
  return text.split(',').map(part => part.trim()).filter(Boolean).map(part => {
   const match = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(part);
   if (!match) unsupported(token, token.value);
   return {imported:match[1], local:match[2] ?? match[1]};
  });
 }
 for (let index = 0; index < scanned.length; index++) {
  const token = scanned[index];
  if (token.kind !== 'code' || !['import', 'export'].includes(token.value)) continue;
  const tail = source.slice(token.start);
  if (token.value === 'import' || scanned[index + 1]?.value === '{') {
   const match = /^(import|export)[ \t]+\{([^\r\n}]+)\}[ \t]+from[ \t]+(['"])([^'"\\\r\n]+)\3[ \t]*;/.exec(tail);
   if (!match) unsupported(token, token.value);
   const reference = {specifier:match[4], bindings:bindings(match[2], token), start:token.start, end:token.start + match[0].length, reexport:token.value === 'export'};
   imports.push(reference);
   if (reference.reexport) for (const binding of reference.bindings) exports.set(binding.local, {reference, imported:binding.imported});
   while (scanned[index + 1]?.start < reference.end) index++;
  } else {
   const declaration = /^export\s+(function|const|let|var)\s+([A-Za-z_$][\w$]*)\b/.exec(tail);
   if (!declaration) unsupported(token, 'export');
   exports.set(declaration[2], null);
   if (declaration[1] !== 'function') {
    let depth = 0;
    for (let j = index + 3; j < scanned.length; j++) {
     const next = scanned[j];
     if (next.kind !== 'code') continue;
     if (next.value === ';' && depth === 0) break;
     if (next.value === ',' && depth === 0) unsupported(token, 'export');
     if (['(', '[', '{'].includes(next.value)) depth++;
     if ([')', ']', '}'].includes(next.value)) depth--;
    }
   }
  }
 }
 return {imports, exports};
}

export async function validateModuleGraph(repositoryRoot) {
 const root = path.resolve(repositoryRoot), dist = path.join(root, 'dist');
 const label = filename => portable(path.relative(root, filename));
 const modules = new Map();
 for (const filename of await listJavaScriptFiles(dist)) {
  if (!filename.endsWith('.js')) throw new Error(`${label(filename)}: browser modules must use .js ESM`);
  modules.set(filename, readModuleSyntax(await readFile(filename, 'utf8'), label(filename)));
 }
 function referenceTarget(filename, specifier) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) throw new Error(`${label(filename)}: ${specifier}: browser imports must be relative .js files`);
  const target = path.resolve(path.dirname(filename), specifier);
  if (!within(dist, target)) throw new Error(`${label(filename)}: ${specifier}: browser/server boundary violation`);
  if (!modules.has(target)) throw new Error(`${label(filename)}: ${specifier}: missing browser module (use an explicit .js extension)`);
  const from = portable(path.relative(dist, filename)), to = portable(path.relative(dist, target));
  const layer = name => name === 'game.js' ? 'composition' : name.startsWith('platform/') ? 'platform' : name.startsWith('presentation/') ? 'presentation' : 'helper';
  const owner = layer(from), dependency = layer(to);
  if (dependency === 'composition' || owner === 'platform' && dependency !== 'platform' || owner === 'presentation' && dependency === 'platform' || owner === 'helper' && ['platform', 'presentation'].includes(dependency)) {
   throw new Error(`${label(filename)}: ${specifier}: ${owner} -> ${dependency} layer boundary violation`);
  }
  return target;
 }
 const edges = new Map();
 for (const [filename, module] of modules) {
  edges.set(filename, module.imports.map(reference => {
   reference.target = referenceTarget(filename, reference.specifier);
   return reference.target;
  }));
 }
 const visited = new Set(), stack = [];
 function visit(filename) {
  if (stack.includes(filename)) throw new Error(`Dependency cycle: ${[...stack.slice(stack.indexOf(filename)), filename].map(label).join(' -> ')}`);
  if (visited.has(filename)) return;
  stack.push(filename);
  for (const target of edges.get(filename)) visit(target);
  stack.pop(); visited.add(filename);
 }
 for (const filename of modules.keys()) visit(filename);
 for (const [filename, module] of modules) for (const reference of module.imports) {
  for (const binding of reference.bindings) if (!modules.get(reference.target).exports.has(binding.imported)) {
   throw new Error(`${label(filename)}: missing named export "${binding.imported}" in ${label(reference.target)} (${reference.specifier})`);
  }
 }

 // Static CommonJS is the server's current dependency form. Never load it here:
 // validation must not listen on a port or execute browser composition code.
 const serverFiles = [...await listJavaScriptFiles(path.join(root, 'server'))];
 try { if ((await stat(path.join(root, 'server.cjs'))).isFile()) serverFiles.push(path.join(root, 'server.cjs')); }
 catch (error) { if (error.code !== 'ENOENT') throw error; }
 for (const filename of serverFiles) {
  const source = await readFile(filename, 'utf8'), scanned = tokens(source, label(filename));
  for (let i = 0; i < scanned.length; i++) {
   const token = scanned[i];
   if (token.kind !== 'code' || token.value !== 'require' || scanned[i + 1]?.value !== '(') continue;
   const reference = scanned[i + 2];
   if (reference?.kind !== 'string' || scanned[i + 3]?.value !== ')') throw new Error(`${label(filename)}: unsupported dynamic require`);
   if (reference.value.startsWith('.') && within(dist, path.resolve(path.dirname(filename), reference.value))) throw new Error(`${label(filename)}: ${reference.value}: server/browser boundary violation`);
  }
  for (const reference of readModuleSyntax(source, label(filename)).imports) {
   if (reference.specifier.startsWith('.') && within(dist, path.resolve(path.dirname(filename), reference.specifier))) throw new Error(`${label(filename)}: ${reference.specifier}: server/browser boundary violation`);
  }
 }
 const htmlFile = path.join(dist, 'index.html');
 const html = (await readFile(htmlFile, 'utf8')).replace(/<!--[\s\S]*?-->/g, '');
 for (const match of html.matchAll(/<(script|link)\b[^>]*\b(src|href)\s*=\s*(['"])(.*?)\3[^>]*>/gi)) {
  const reference = match[4], target = path.resolve(dist, reference);
  if (!within(dist, target)) throw new Error(`dist/index.html: ${reference}: asset boundary violation`);
  try { if (!(await stat(target)).isFile()) throw new Error('not a file'); }
  catch { throw new Error(`dist/index.html: ${reference}: missing static asset`); }
 }
 return {modules, edges};
}
