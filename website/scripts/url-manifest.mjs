#!/usr/bin/env node
// Build migration/url-manifest.json: maps every Docusaurus source file to the
// URL it was published at, using the metadata Docusaurus writes to
// `.docusaurus/` during a build.
//
// Run against a *scratch copy* of the old site that has been built, never the
// original (PLAN.md §7.1):
//
//   rsync -a --exclude node_modules --exclude build --exclude .docusaurus website/ /tmp/x/
//   (cd /tmp/x && npm ci && npx docusaurus build)
//   node scripts/url-manifest.mjs --docusaurus /tmp/x
//
// The manifest is committed, so `migrate.mjs` does not need a Docusaurus build.

import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values } = parseArgs({
  options: {
    docusaurus: { type: 'string' },
    out: { type: 'string', default: path.join(root, 'migration/url-manifest.json') },
  },
});
if (!values.docusaurus) {
  console.error('usage: url-manifest.mjs --docusaurus <built-copy-of-website> [--out file]');
  process.exit(2);
}

const gen = path.join(values.docusaurus, '.docusaurus');

async function readPluginEntries(dir, prefix) {
  const files = (await readdir(dir)).filter((f) => f.startsWith(prefix) && f.endsWith('.json'));
  const out = [];
  for (const f of files) out.push(JSON.parse(await readFile(path.join(dir, f), 'utf8')));
  return out;
}

const entries = {};
const add = (kind, m) => {
  const source = m.source.replace(/^@site\//, '');
  entries[source] = {
    kind,
    permalink: m.permalink,
    title: m.title,
    ...(m.date ? { date: m.date.slice(0, 10) } : {}),
  };
};

for (const m of await readPluginEntries(
  path.join(gen, 'docusaurus-plugin-content-docs/default'),
  'site-docs-',
)) add('docs', m);
for (const m of await readPluginEntries(
  path.join(gen, 'docusaurus-plugin-content-blog/default'),
  'site-blog-',
)) add('blog', m);

// Sitemap URLs, for verify-urls.mjs.
const sitemap = await readFile(path.join(values.docusaurus, 'build/sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).sort();

const sorted = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)));
await mkdir(path.dirname(values.out), { recursive: true });
await writeFile(
  values.out,
  JSON.stringify({ generated: new Date().toISOString(), files: sorted, sitemap: urls }, null, 2) + '\n',
);
const counts = Object.values(sorted).reduce((a, e) => ((a[e.kind] = (a[e.kind] ?? 0) + 1), a), {});
console.log(`wrote ${values.out}:`, counts, `sitemap=${urls.length}`);
