#!/usr/bin/env node
// Tiny zero-dependency bundler: flattens the ES-module graph starting at
// src/main.js into one script and inlines it (plus styles.css) into a single
// self-contained dist/pixelworks.html.
//
// It only supports the ESM subset documented in docs/ARCHITECTURE.md:
//   import { a, b } from './x.js';      (also multi-line)
//   import './x.js';
//   export const/let/function/class ...
// No default exports, no renaming exports, no namespace imports.

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ENTRY = path.join(ROOT, 'src', 'main.js');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(OUT_DIR, 'pixelworks.html');

const IMPORT_RE = /^[ \t]*import\s+(?:\{[\s\S]*?\}\s*from\s*)?['"]([^'"]+)['"];?[ \t]*\r?\n?/gm;
const BAD_RE = /^[ \t]*(?:export\s+default|import\s+\*|export\s*\{)/m;

const seen = new Map();
const order = [];

function collect(file) {
  const abs = path.resolve(file);
  if (seen.has(abs)) return;
  seen.set(abs, true);
  if (!fs.existsSync(abs)) throw new Error('Missing module: ' + abs);
  const src = fs.readFileSync(abs, 'utf8');

  const bad = src.match(BAD_RE);
  if (bad) {
    throw new Error(
      `${path.relative(ROOT, abs)}: unsupported syntax "${bad[0].trim()}" ` +
      '— see docs/ARCHITECTURE.md (ESM subset).'
    );
  }

  const deps = [];
  let m;
  IMPORT_RE.lastIndex = 0;
  while ((m = IMPORT_RE.exec(src)) !== null) deps.push(m[1]);
  for (const dep of deps) {
    if (!dep.startsWith('.')) throw new Error('Only relative imports allowed: ' + dep);
    collect(path.resolve(path.dirname(abs), dep));
  }

  const body = src.replace(IMPORT_RE, '').replace(/^[ \t]*export\s+(?=(?:const|let|var|function|class|async)\b)/gm, '');
  order.push({ abs, body });
}

function checkDuplicateTopLevelNames(modules) {
  const decl = /^(?:const|let|var|function|class|async function)\s+([A-Za-z_$][\w$]*)/gm;
  const owner = new Map();
  const dupes = [];
  for (const mod of modules) {
    let m;
    decl.lastIndex = 0;
    while ((m = decl.exec(mod.body)) !== null) {
      const name = m[1];
      if (owner.has(name) && owner.get(name) !== mod.abs) {
        dupes.push(`${name} (${path.relative(ROOT, owner.get(name))} vs ${path.relative(ROOT, mod.abs)})`);
      } else {
        owner.set(name, mod.abs);
      }
    }
  }
  if (dupes.length) {
    throw new Error('Duplicate top-level names across modules:\n  - ' + dupes.join('\n  - '));
  }
}

collect(ENTRY);
checkDuplicateTopLevelNames(order);

const bundle = order
  .map((m) => `\n/* ===== ${path.relative(ROOT, m.abs)} ===== */\n${m.body.trim()}\n`)
  .join('\n');

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.existsSync(path.join(ROOT, 'styles.css'))
  ? fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8')
  : '';

const beforeCss = html;
html = html.replace(/<link[^>]+href=["']\.?\/?styles\.css["'][^>]*>/i, () => `<style>\n${css}\n</style>`);
if (css && html === beforeCss) throw new Error('Failed to inline styles.css — check the <link> tag in index.html');

const beforeScript = html;
html = html.replace(
  /<script[^>]+src=["']\.?\/?src\/main\.js["'][^>]*><\/script>/i,
  () => `<script type="module">\n"use strict";\n${bundle}\n</script>`
);
if (html === beforeScript) throw new Error('Failed to inline src/main.js — check the <script> tag in index.html');

// Nothing may still be loaded from disk: a leftover src=/href= would mean the
// single-file build silently depends on files that are not shipped with it.
const leftover = html.match(/<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*["'](?!https?:|data:|#)[^"']+["'][^>]*>/i);
if (leftover) throw new Error('Un-inlined external reference in dist output: ' + leftover[0]);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, html);
console.log(`Bundled ${order.length} modules → ${path.relative(ROOT, OUT_FILE)} (${(html.length / 1024).toFixed(1)} kB)`);
