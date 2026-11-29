#!/usr/bin/env node
// PLAN.md §10.3: every URL in the old Docusaurus sitemap must resolve in dist/,
// either as a page or as a redirect (Astro redirect page or public/_redirects).
// Journal URLs are reported separately: the journal is deferred (D3).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const { sitemap } = JSON.parse(readFileSync(path.join(root, 'migration/url-manifest.json'), 'utf8'));
const redirects = new Map(
  readFileSync(path.join(dist, '_redirects'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(/\s+/)),
);

const fileFor = (url) => {
  const p = decodeURIComponent(url).replace(/\/$/, '');
  for (const c of [path.join(dist, p, 'index.html'), path.join(dist, `${p}.html`), path.join(dist, p)]) {
    if (existsSync(c) && !c.endsWith(path.sep)) {
      try {
        if (readFileSync(c).length >= 0) return c;
      } catch {}
    }
  }
  return null;
};

const ok = [], redirected = [], deferred = [], missing = [];
for (const url of sitemap) {
  if (url.startsWith('/journal')) {
    (fileFor(url) ? ok : deferred).push(url);
    continue;
  }
  const f = fileFor(url);
  if (f) {
    const html = readFileSync(f, 'utf8');
    if (/http-equiv="refresh"/i.test(html.slice(0, 2000))) redirected.push(url);
    else ok.push(url);
  } else if (redirects.has(url) || redirects.has(url.replace(/\/$/, ''))) redirected.push(url);
  else missing.push(url);
}

console.log(`old sitemap URLs: ${sitemap.length}`);
console.log(`  pages:      ${ok.length}`);
console.log(`  redirected: ${redirected.length}${redirected.length ? `  (${redirected.join(', ')})` : ''}`);
console.log(`  deferred (journal, D3): ${deferred.length}`);
if (missing.length) {
  console.error(`  MISSING:    ${missing.length}\n    ${missing.join('\n    ')}`);
  process.exit(1);
}
console.log('verify-urls: ok');
