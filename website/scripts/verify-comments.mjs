#!/usr/bin/env node
// PLAN.md §10.4: the built pages that render comments must be exactly the pages
// whose *source* (in the old website/) has a block-level <Comments /> tag.
//   node scripts/verify-comments.mjs [--source ../website]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({ options: { source: { type: 'string', default: path.resolve(root, '../website') } } });
const dist = path.join(root, 'dist');
const { files } = JSON.parse(readFileSync(path.join(root, 'migration/url-manifest.json'), 'utf8'));

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const f = path.join(d, n);
    return statSync(f).isDirectory() ? walk(f) : [f];
  });

// Expected: source files with a standalone <Comments /> line outside code fences.
const expected = new Set();
for (const [src, meta] of Object.entries(files)) {
  const text = readFileSync(path.join(values.source, src), 'utf8');
  let inFence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    else if (!inFence && /^<Comments\s*\/>\s*$/.test(line)) {
      expected.add(meta.permalink);
      break;
    }
  }
}

// Actual: built pages containing the placeholder element.
const actual = new Map();
for (const f of walk(dist).filter((f) => f.endsWith('.html'))) {
  const n = (readFileSync(f, 'utf8').match(/<giscus-comments[\s>]/g) ?? []).length;
  if (!n) continue;
  const url = '/' + path.relative(dist, f).replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  actual.set(url.replace(/\/$/, ''), n);
}

const problems = [];
for (const u of expected) if (!actual.has(u)) problems.push(`missing comments: ${u}`);
for (const [u, n] of actual) {
  if (!expected.has(u)) problems.push(`unexpected comments: ${u}`);
  if (n > 1) problems.push(`${n} comment widgets on ${u}`);
}
// The client that turns placeholders into giscus must be in the bundle.
const bundle = walk(path.join(dist, '_astro')).filter((f) => f.endsWith('.js')).some((f) => readFileSync(f, 'utf8').includes('giscus-comments'));
if (!bundle) problems.push('giscus client (<giscus-comments> definition) not found in dist/_astro');

console.log(`source pages with <Comments />: ${expected.size}; built pages with comments: ${actual.size}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('verify-comments: ok');
