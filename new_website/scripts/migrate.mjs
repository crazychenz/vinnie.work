#!/usr/bin/env node
// Repeatable Docusaurus → Starlight content migration (PLAN.md §7).
//
//   node scripts/migrate.mjs [--source ../website]
//
// Reads ONLY from --source. Regenerates (wipes first):
//   src/content/docs/blog/**   from <source>/blog
//   src/content/docs/docs/**   from <source>/docs
//   public/**                  from <source>/static  (+ public/files/** for linked assets)
// and writes migration/migration-report.md.
//
// Hand-maintained content (e.g. src/content/docs/about.mdx) is never touched.

import { chmod, cp, mkdir, readdir, readFile, rm as fsRm, writeFile, copyFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'src/content/docs');
const PUBLIC = path.join(ROOT, 'public');
const FILES_URL = '/files'; // public URL prefix for non-image co-located assets

const MD_EXT = new Set(['.md', '.mdx']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif']);
const SKIP_EXT = new Set(['.draft-md', '.bkp']);

/** Extra `_redirects` lines (host-level; Astro `redirects` covers dev + plain hosts). */
const EXTRA_REDIRECTS = [
  '',
  '# --- Added by the Starlight migration (scripts/migrate.mjs) ---',
  '/blog/archive /blog',
  ...Array.from({ length: 10 }, (_, i) => `/blog/page/${i + 2} /blog/${i + 2}`),
  '/blog/atom.xml /blog/rss.xml',
  '/markdown-page /blog',
];

// ---------------------------------------------------------------------------

export async function main(argv = process.argv.slice(2)) {
  const { values } = parseArgs({
    args: argv,
    options: {
      source: { type: 'string', default: path.resolve(ROOT, '../website') },
      // Convert just one subtree (e.g. docs/GitOpsDrivenStack) into the existing
      // site, leaving everything else alone. Used by scripts/update_gods.sh.
      only: { type: 'string' },
    },
  });
  const source = path.resolve(values.source);
  const only = values.only?.replace(/^\/+|\/+$/g, '');
  const manifest = JSON.parse(await readFile(path.join(ROOT, 'migration/url-manifest.json'), 'utf8'));
  const report = new Report();
  const ctx = { source, only, manifest: manifest.files, report, assets: new Map(), slugs: new Map() };

  let keepRootMeta;
  if (only) {
    if (!/^(blog|docs)\//.test(only)) throw new Error('--only must be under blog/ or docs/');
    const rootMeta = path.join(CONTENT, only, '_meta.yml');
    if (existsSync(rootMeta)) keepRootMeta = YAML.parse(await readFile(rootMeta, 'utf8'));
    await rm(path.join(CONTENT, only), { recursive: true, force: true });
    await rm(path.join(PUBLIC, FILES_URL, only), { recursive: true, force: true });
    // Pages outside the subtree stay; know their slugs so links to them resolve.
    for (const rel of await walk(CONTENT)) {
      if (!MD_EXT.has(path.extname(rel))) continue;
      const { fm } = splitFrontmatter(await readFile(path.join(CONTENT, rel), 'utf8'));
      if (fm.slug) ctx.slugs.set(String(fm.slug), { srcRel: `(existing) ${rel}` });
    }
  } else {
    await rm(path.join(CONTENT, 'blog'), { recursive: true, force: true });
    await rm(path.join(CONTENT, 'docs'), { recursive: true, force: true });
    await rm(PUBLIC, { recursive: true, force: true });
  }

  // 1. Collect every page first: links between pages need all slugs up front.
  const pages = [];
  for (const dir of only ? [only] : ['blog', 'docs']) {
    const kind = dir.split('/')[0];
    for (const rel of await walk(path.join(source, dir))) {
      const srcRel = `${dir}/${rel}`;
      if (isExcluded(srcRel.slice(kind.length + 1))) continue;
      if (MD_EXT.has(path.extname(rel))) pages.push(await loadPage(ctx, kind, srcRel));
    }
  }
  for (const p of pages) {
    if (ctx.slugs.has(p.slug)) report.error(`duplicate slug ${p.slug}: ${ctx.slugs.get(p.slug).srcRel} and ${p.srcRel}`);
    ctx.slugs.set(p.slug, p);
  }
  ctx.pageBySrc = new Map(pages.map((p) => [p.srcRel, p]));
  ctx.implicitOrder = await implicitSidebarOrder(ctx, pages);

  // 2. Transform and write pages.
  for (const p of pages) await writePage(ctx, p);

  // 3. Sidebar metadata: _category_.yml → _meta.yml (and collapsed dirs).
  await writeSidebarMeta(ctx);
  if (keepRootMeta) {
    // The subtree's own position among its siblings can't be recomputed from
    // inside it; keep what the full migration wrote.
    const f = path.join(CONTENT, only, '_meta.yml');
    const meta = existsSync(f) ? YAML.parse(await readFile(f, 'utf8')) : {};
    await writeFile(f, YAML.stringify({ ...meta, order: keepRootMeta.order ?? meta.order }));
  }

  // 4. Static files and linked assets.
  if (!only) await copyStatic(ctx);
  for (const [srcRel, dest] of ctx.assets) await copyAsset(ctx, srcRel, dest);

  const reportName = only ? `migration-report-${only.replace(/\//g, '_')}.md` : 'migration-report.md';
  await report.write(path.join(ROOT, 'migration', reportName), ctx, pages);
  console.log(report.summary(pages).replace('migration/migration-report.md', `migration/${reportName}`));
  if (report.errors.length) process.exitCode = 1;
}

/** rm -rf that also handles trees left read-only (update_gods.sh makes some). */
async function rm(target, opts) {
  const unlock = async (p) => {
    let entries;
    try {
      await chmod(p, 0o755);
      entries = await readdir(p, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) await unlock(f);
      else await chmod(f, 0o644).catch(() => {});
    }
  };
  if (existsSync(target)) await unlock(target);
  return fsRm(target, opts);
}

// ---------------------------------------------------------------------------
// Discovery

async function walk(dir, base = dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full, base)));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out.sort();
}

/** Docusaurus ignores `_`-prefixed files and directories (except `_category_`). */
function isExcluded(rel) {
  const parts = rel.split('/');
  if (parts.some((s) => s.startsWith('_') && !/^_category_\.ya?ml$/.test(s))) return true;
  return [...SKIP_EXT].some((e) => rel.endsWith(e));
}

function splitFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { fm: {}, body: text };
  return { fm: YAML.parse(m[1]) ?? {}, body: text.slice(m[0].length) };
}

async function loadPage(ctx, kind, srcRel) {
  const raw = await readFile(path.join(ctx.source, srcRel), 'utf8');
  const { fm, body } = splitFrontmatter(raw);
  const known = ctx.manifest[srcRel];
  const computed = kind === 'blog' ? blogPermalink(srcRel, fm) : docPermalink(srcRel, fm);
  if (known && known.permalink !== computed) {
    ctx.report.note('slug-calc', `${srcRel}: manifest ${known.permalink} vs computed ${computed} (using manifest)`);
  }
  if (!known && !fm.draft) {
    const msg = `${srcRel}: not in URL manifest and not a draft (computed ${computed})`;
    if (ctx.only) ctx.report.note('new-pages', msg);
    else ctx.report.warn(msg);
  }
  const permalink = known?.permalink ?? computed;
  return {
    kind,
    srcRel,
    fm,
    body,
    known,
    permalink,
    slug: permalink.replace(/^\//, ''),
    ext: path.extname(srcRel),
  };
}

/** Docusaurus number-prefix stripping: `01-foo` / `1_foo` / `1.foo` → `foo`. */
const stripNumberPrefix = (s) => s.replace(/^\d+[-_.]/, '');

function docPermalink(srcRel, fm) {
  const rel = srcRel.replace(/^docs\//, '');
  const dir = path.posix.dirname(rel) === '.' ? [] : path.posix.dirname(rel).split('/').map(stripNumberPrefix);
  if (fm.slug) {
    const s = String(fm.slug);
    return s.startsWith('/') ? `/docs${s}` : `/docs/${[...dir, s].join('/')}`;
  }
  let name = stripNumberPrefix(path.posix.basename(rel).replace(/\.mdx?$/, ''));
  const isIndex = /^(index|readme)$/i.test(name) || name.toLowerCase() === (dir.at(-1) ?? '').toLowerCase();
  return `/docs/${(isIndex ? dir : [...dir, name]).join('/')}`.replace(/\/$/, '');
}

function blogPermalink(srcRel, fm) {
  if (fm.slug) {
    const s = String(fm.slug).replace(/^\//, '');
    return `/blog/${s}`;
  }
  const base = path.posix.basename(srcRel).replace(/\.mdx?$/, '');
  const m = /^(\d{4})-(\d{2})-(\d{2})-(.*)$/.exec(base);
  return m ? `/blog/${m[1]}/${m[2]}/${m[3]}/${m[4]}` : `/blog/${base}`;
}

function blogDate(p) {
  if (p.known?.date) return p.known.date;
  if (p.fm.date) return String(p.fm.date instanceof Date ? p.fm.date.toISOString() : p.fm.date).slice(0, 10);
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(path.posix.basename(p.srcRel)) ?? /(\d{4})\/(\d{2})\/(\d{2})/.exec(p.srcRel);
  if (!m) throw new Error(`cannot determine date for ${p.srcRel}`);
  return `${m[1]}-${m[2]}-${m[3]}`;
}

// ---------------------------------------------------------------------------
// Page transform

async function writePage(ctx, p) {
  const r = ctx.report;
  let body = p.body.replace(/\r\n/g, '\n');
  let ext = p.ext;

  // --- Title. Starlight needs `title`; Docusaurus could take it from a leading H1.
  const h1 = leadingH1(body);
  let title = p.fm.title;
  let sidebarLabel = p.fm.sidebar_label;
  if (p.kind === 'docs' && h1) {
    // Docusaurus rendered the content H1 as the page heading; Starlight renders
    // `title` as the H1, so move it there and keep the old title for the sidebar.
    body = body.slice(0, h1.start) + body.slice(h1.end);
    if (title && title !== h1.text && !sidebarLabel) sidebarLabel = title;
    title = h1.text;
  }
  title ??= p.known?.title ?? path.posix.basename(p.srcRel).replace(/\.mdx?$/, '');

  // --- Body transforms (code-aware).
  body = transformOutsideCode(body, (seg) => {
    let s = seg;
    // Excerpt marker.
    s = s.replace(/^[ \t]*(?:<!--\s*truncate\s*-->|\{\/\*\s*truncate\s*\*\/\})[ \t]*$/gm, () => '<!-- excerpt -->');
    // Admonitions: warning → caution, info → note, `:::type Title` → `:::type[Title]`.
    s = s.replace(/^([ \t]*)(:{3,})[ \t]*([a-z]+)(?:[ \t]+([^\n{]*?))?[ \t]*$/gm, (all, ind, colons, type, label) => {
      const map = { warning: 'caution', info: 'note', important: 'note', success: 'tip', secondary: 'note' };
      const t = map[type] ?? type;
      if (!['note', 'tip', 'caution', 'danger'].includes(t)) {
        r.warn(`${p.srcRel}: unknown admonition type :::${type}`);
        return all;
      }
      if (map[type]) r.count(`admonition ${type}→${t}`);
      return `${ind}${colons}${t}${label ? `[${label}]` : ''}`;
    });
    return s;
  });

  // Validate <Comments /> tags: they must stand alone as blocks to be recognised.
  const commentTags = countOutsideCode(body, /^<Comments\s*\/>[ \t]*$/gm);
  const looseTags = countOutsideCode(body, /<Comments\b/g) - commentTags;
  if (looseTags > 0) r.warn(`${p.srcRel}: ${looseTags} <Comments> tag(s) not on a line of their own`);
  if (commentTags) {
    r.commentPages.push(p.permalink);
    if (!/(^|\n)\s*\n<Comments\s*\/>[ \t]*(\n\s*\n|\n?$)/.test(body)) r.warn(`${p.srcRel}: <Comments /> lacks blank lines around it`);
  }
  if (commentTags > 1) r.warn(`${p.srcRel}: ${commentTags} <Comments /> tags; giscus supports one per page`);

  // --- MD vs MDX.
  if (ext === '.md') {
    // Docusaurus parsed .md as MDX; Astro parses it as CommonMark. Convert the
    // few MDX-isms that occur in prose/HTML.
    body = transformOutsideCode(body, (s) =>
      s
        .replace(/\{\/\*([\s\S]*?)\*\/\}/g, (_, c) => (r.count('md: {/* */} → <!-- -->'), `<!--${c.replace(/--/g, '- -')}-->`))
        .replace(/style=\{\{([^}]*)\}\}/g, (_, obj) => (r.count('md: style={{}} → style=""'), `style="${styleObjectToCss(obj, p, r)}"`))
        .replace(/\bclassName=/g, () => (r.count('md: className → class'), 'class=')),
    );
    const leftovers = countOutsideCode(body, /^(import|export)\s.+from\s+['"]/gm);
    if (leftovers) r.warn(`${p.srcRel}: ${leftovers} import/export line(s) outside code in a .md file`);
  } else {
    // .mdx: MDX 2+ has no HTML comments.
    body = transformOutsideCode(body, (s) =>
      s.replace(/<!--([\s\S]*?)-->/g, (_, c) => (r.count('mdx: <!-- --> → {/* */}'), `{/*${c.replace(/\*\//g, '* /')}*/}`)),
    );
    body = body.replace(
      /^import\s+\{\s*CollectionContainer,\s*CollectionGroup\s*\}\s+from\s+['"][^'"]+Collections['"];?[ \t]*$/m,
      () => (
        r.count('mdx: Collections import rewritten'),
        "import CollectionContainer from '~/components/Collections/CollectionContainer.astro';\nimport CollectionGroup from '~/components/Collections/CollectionGroup.astro';"
      ),
    );
    if (/import\s+ReactPlayer\s+from\s+['"]react-player['"];?/.test(body)) {
      body = body.replace(/^import\s+ReactPlayer\s+from\s+['"]react-player['"];?\s*\n/m, '');
      body = body.replace(/<ReactPlayer\b([^>]*?)\/>/g, (_, attrs) => {
        const url = /url=['"]([^'"]+)['"]/.exec(attrs)?.[1];
        r.count('mdx: ReactPlayer → <video>');
        return `<video controls preload="metadata" src="${url}" style={{ maxWidth: '100%' }}></video>`;
      });
    }
    if (/from\s+['"]react|@docusaurus|@theme|@site/.test(body)) r.warn(`${p.srcRel}: React/Docusaurus import remains`);
  }

  // --- webpack-isms: src={require('./x.jpg').default} → src="/files/…".
  body = transformOutsideCode(body, (s) =>
    s.replace(/=\{\s*require\(\s*(['"])([^'"]+)\1\s*\)(?:\.default)?\s*\}/g, (_, _q, rel) => {
      r.count('require() → static URL');
      return `="${resolveTarget(ctx, p, rel, false)}"`;
    }),
  );

  // --- Links and assets.
  body = rewriteLinks(ctx, p, body);

  // --- Front matter.
  const fm = {};
  fm.title = title;
  if (p.fm.description) fm.description = p.fm.description;
  fm.slug = p.slug;
  if (p.kind === 'blog') {
    fm.date = blogDate(p);
    if (p.fm.authors) fm.authors = p.fm.authors;
    if (p.fm.tags) fm.tags = p.fm.tags;
  }
  if (p.fm.draft === true) fm.draft = true;
  const sidebar = {};
  if (p.fm.sidebar_position !== undefined) sidebar.order = Number(p.fm.sidebar_position);
  else if (ctx.implicitOrder.has(p.srcRel)) sidebar.order = ctx.implicitOrder.get(p.srcRel);
  if (sidebarLabel) sidebar.label = String(sidebarLabel);
  if (Object.keys(sidebar).length) fm.sidebar = sidebar;
  if (p.fm.full_width) {
    fm.fullWidth = true;
    fm.tableOfContents = false;
  }
  if (p.fm.hide_table_of_contents) fm.tableOfContents = false;
  const handled = new Set(['title', 'description', 'slug', 'date', 'authors', 'tags', 'draft', 'sidebar_position', 'sidebar_label', 'full_width', 'hide_table_of_contents']);
  for (const k of Object.keys(p.fm)) if (!handled.has(k)) r.note('dropped-frontmatter', `${p.srcRel}: ${k}`);

  const yaml = YAML.stringify(fm, { lineWidth: 0 }).trimEnd();
  const out = `---\n${yaml}\n---\n\n${body.replace(/^\s*\n/, '')}`;
  const dest = path.join(CONTENT, p.srcRel.replace(/\.mdx?$/, ext));
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, out);
  r.count(`${p.kind} pages written`);
}

/** First block is `# Heading` (ignoring blank lines, imports, HTML comments). */
function leadingH1(body) {
  const re = /^(?:[ \t]*(?:\n|import\s[^\n]*\n|<!--[\s\S]*?-->[ \t]*\n))*#[ \t]+([^\n]+?)[ \t#]*(?:\n|$)/;
  const m = re.exec(body);
  if (!m) return null;
  const hStart = m.index + m[0].search(/^#[ \t]/m);
  return { text: m[1].replace(/\\([\\`*_{}[\]()#+\-.!<>])/g, '$1'), start: hStart, end: m.index + m[0].length };
}

function styleObjectToCss(obj, p, r) {
  const decls = [];
  for (const part of obj.split(',')) {
    const m = /^\s*([A-Za-z]+)\s*:\s*(?:"([^"]*)"|'([^']*)'|([\d.]+))\s*$/.exec(part);
    if (!m) {
      if (part.trim()) r.warn(`${p.srcRel}: cannot convert style entry "${part.trim()}"`);
      continue;
    }
    const prop = m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const val = m[2] ?? m[3] ?? (/^(width|height|margin|padding|top|left|right|bottom|font-size|border-radius|min-|max-)/.test(prop) ? `${m[4]}px` : m[4]);
    decls.push(`${prop}: ${val}`);
  }
  return decls.join('; ');
}

// ---------------------------------------------------------------------------
// Code-aware text processing

/** Split into [text, isCode] segments: fenced blocks and inline code spans are code. */
function segments(text) {
  const out = [];
  const lines = text.split(/(?<=\n)/);
  let buf = '';
  let fence = null;
  let code = '';
  for (const line of lines) {
    if (fence) {
      code += line;
      if (new RegExp(`^[ \\t]*${fence[0] === '`' ? '`' : '~'}{${fence.length},}[ \\t]*\\n?$`).test(line)) {
        out.push([code, true]);
        code = '';
        fence = null;
      }
      continue;
    }
    const f = /^[ \t]*(`{3,}|~{3,})/.exec(line);
    if (f) {
      if (buf) out.push([buf, false]);
      buf = '';
      fence = f[1];
      code = line;
      continue;
    }
    buf += line;
  }
  if (fence) out.push([code, true]);
  if (buf) out.push([buf, false]);
  // Inline code spans inside text segments.
  const fine = [];
  for (const [s, isCode] of out) {
    if (isCode) {
      fine.push([s, true]);
      continue;
    }
    let last = 0;
    for (const m of s.matchAll(/(`+)(?!`)[\s\S]*?[^`]\1(?!`)|(`+)(?!`)\S\2(?!`)/g)) {
      if (m.index > last) fine.push([s.slice(last, m.index), false]);
      fine.push([m[0], true]);
      last = m.index + m[0].length;
    }
    if (last < s.length) fine.push([s.slice(last), false]);
  }
  return fine;
}

function transformOutsideCode(text, fn) {
  // Join consecutive text segments so multi-line regexes see whole runs.
  const segs = segments(text);
  let out = '';
  let run = '';
  const placeholders = [];
  for (const [s, isCode] of segs) {
    if (isCode && !s.includes('\n') ) {
      // inline code: protect with a placeholder so the text run stays contiguous
      placeholders.push(s);
      run += `\u0000${placeholders.length - 1}\u0000`;
    } else if (isCode) {
      out += restore(fn(run), placeholders) + s;
      run = '';
    } else run += s;
  }
  out += restore(fn(run), placeholders);
  return out;
}
const restore = (s, ph) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => ph[Number(i)]);

function countOutsideCode(text, re) {
  let n = 0;
  transformOutsideCode(text, (s) => {
    n += (s.match(re) ?? []).length;
    return s;
  });
  return n;
}

// ---------------------------------------------------------------------------
// Links

const isExternal = (u) => /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//');

function rewriteLinks(ctx, p, body) {
  const fix = (target, { image = false } = {}) => resolveTarget(ctx, p, target, image);
  return transformOutsideCode(body, (text) => {
    // Commented-out content is never rendered: leave links inside comments alone.
    const comments = [];
    const s0 = text.replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, (c) => `\u0001${comments.push(c) - 1}\u0001`);
    const out = s0
      // Markdown images ![alt](target "title")
      .replace(/(!\[[^\]]*\]\()(<[^>]+>|[^)\s]+)((?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\))/g, (_, a, t, b) => a + fix(t, { image: true }) + b)
      // Markdown links [text](target "title") — not images.
      .replace(/((?:^|[^!])\[(?:[^\]\[]|\[[^\]]*\])*\]\()(<[^>]+>|[^)\s]+)((?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\))/g, (_, a, t, b) => a + fix(t) + b)
      // Reference definitions [id]: target
      .replace(/^([ \t]*\[[^\]]+\]:[ \t]*)(<[^>]+>|\S+)/gm, (_, a, t) => a + fix(t))
      // Raw HTML href/src attributes.
      .replace(/(\s(?:href|src)=)(["'])([^"']+)\2/g, (_, a, q, t) => a + q + fix(t, { html: true }) + q);
    return out.replace(/\u0001(\d+)\u0001/g, (_, i) => comments[Number(i)]);
  });
}

function resolveTarget(ctx, p, rawTarget, image) {
  const angle = rawTarget.startsWith('<');
  const target = angle ? rawTarget.slice(1, -1) : rawTarget;
  if (!target || isExternal(target) || target.startsWith('#') || target.startsWith('{')) return rawTarget;
  const wrap = (u) => (angle ? `<${u}>` : u);
  const [, pathPart, suffix = ''] = /^([^?#]*)([?#].*)?$/.exec(target);

  if (pathPart.startsWith('/')) {
    // Site-absolute. Docusaurus allowed /docs/Foo.md style file links too.
    const asFile = pathPart.match(/\.mdx?$/) ? `${pathPart.slice(1)}` : null;
    if (asFile && ctx.pageBySrc.has(asFile)) return wrap(ctx.pageBySrc.get(asFile).permalink + suffix);
    return rawTarget;
  }

  let decoded;
  try {
    decoded = decodeURI(pathPart);
  } catch {
    decoded = pathPart;
  }
  const fileRel = path.posix.normalize(path.posix.join(path.posix.dirname(p.srcRel), decoded));
  const abs = path.join(ctx.source, fileRel);

  // Link to another page by file.
  for (const cand of [fileRel, `${fileRel}.md`, `${fileRel}.mdx`]) {
    if (MD_EXT.has(path.extname(cand)) && ctx.pageBySrc.has(cand)) {
      const linked = ctx.pageBySrc.get(cand);
      if (cand !== fileRel && !decoded.match(/\.mdx?$/)) {
        // Extensionless link that happens to match a file: Docusaurus resolved it
        // as a URL relative to the page; check both agree.
        const urlRes = new URL(pathPart, `https://x${p.permalink}`).pathname;
        if (decodeURI(urlRes) !== linked.permalink) {
          ctx.report.note('link-ambiguous', `${p.srcRel}: "${target}" URL-resolves to ${urlRes}, file is ${linked.permalink}; using URL`);
          return wrap(urlRes + suffix);
        }
      }
      ctx.report.count('links → page');
      return wrap(linked.permalink + suffix);
    }
  }

  // Link to a co-located file.
  if (existsSync(abs) && !isDir(abs)) {
    const ext = path.extname(fileRel).toLowerCase();
    if (image && IMAGE_EXT.has(ext)) {
      // Markdown image: keep relative; Astro optimises it. Copy next to the page.
      ctx.assets.set(fileRel, path.join(CONTENT, fileRel));
      ctx.report.count('images (co-located)');
      return rawTarget;
    }
    ctx.assets.set(fileRel, path.join(PUBLIC, FILES_URL, fileRel));
    ctx.report.count('assets → /files');
    return wrap(encodeURI(`${FILES_URL}/${fileRel}`) + suffix);
  }

  // Not a file: Docusaurus semantics are URL-relative to the page.
  const urlRes = new URL(pathPart || '.', `https://x${p.permalink}`).pathname;
  const decodedUrl = decodeURI(urlRes).replace(/\/$/, '');
  if (ctx.slugs.has(decodedUrl.replace(/^\//, ''))) {
    ctx.report.count('links → page (url-relative)');
    return wrap(urlRes.replace(/\/$/, '') + suffix);
  }
  // Static file in website/static?
  if (existsSync(path.join(ctx.source, 'static', decodedUrl))) return wrap(urlRes + suffix);
  ctx.report.brokenLinks.push(`${p.srcRel}: ${target}`);
  return rawTarget;
}

function isDir(p) {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Docusaurus sorts sidebar items without a position after positioned ones, by
 * source name in plain code-unit (ASCII) order: `ARM64` < `Approaches`.
 * Starlight compares slugs case-insensitively, so give every unpositioned doc
 * and directory an explicit order that reproduces the Docusaurus sequence.
 */
async function implicitSidebarOrder(ctx, pages) {
  const BASE = 100000;
  const position = new Map(); // srcRel (file or dir) → explicit position | undefined
  for (const p of pages) if (p.kind === 'docs') position.set(p.srcRel, p.fm.sidebar_position);
  for (const p of pages) {
    if (p.kind !== 'docs') continue;
    for (let d = path.posix.dirname(p.srcRel); d !== 'docs'; d = path.posix.dirname(d)) {
      if (position.has(d)) continue;
      let pos;
      for (const name of ['_category_.yml', '_category_.yaml', '_category_.json']) {
        const f = path.join(ctx.source, d, name);
        if (!existsSync(f)) continue;
        const cat = name.endsWith('.json') ? JSON.parse(await readFile(f, 'utf8')) : YAML.parse(await readFile(f, 'utf8')) ?? {};
        pos = cat.position;
      }
      position.set(d, pos);
    }
  }
  const byParent = new Map();
  for (const [item, pos] of position) {
    if (pos !== undefined) continue;
    const parent = path.posix.dirname(item);
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(item);
  }
  const order = new Map();
  for (const items of byParent.values()) {
    items.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); // code-unit order, like Docusaurus
    items.forEach((item, i) => order.set(item, BASE + i));
  }
  return order;
}

// ---------------------------------------------------------------------------
// Assets, static, sidebar metadata

async function copyAsset(ctx, srcRel, dest) {
  await mkdir(path.dirname(dest), { recursive: true });
  await copyFile(path.join(ctx.source, srcRel), dest);
  // Standalone HTML pages (e.g. a draw.io viewer) pull in siblings by relative URL.
  if (/\.html?$/i.test(srcRel)) {
    const html = await readFile(path.join(ctx.source, srcRel), 'utf8');
    for (const m of html.matchAll(/\s(?:src|href)=["']([^"'#?]+)["']/g)) {
      if (isExternal(m[1]) || m[1].startsWith('/')) continue;
      const dep = path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), m[1]));
      if (existsSync(path.join(ctx.source, dep)) && !ctx.assets.has(dep)) {
        ctx.assets.set(dep, path.join(path.dirname(dest), m[1]));
        await copyAsset(ctx, dep, path.join(path.dirname(dest), m[1]));
      }
    }
  }
}

async function copyStatic(ctx) {
  await cp(path.join(ctx.source, 'static'), PUBLIC, { recursive: true });
  const legacy = await readFile(path.join(ctx.source, 'static/_redirects'), 'utf8');
  await writeFile(path.join(PUBLIC, '_redirects'), `${legacy.trimEnd()}\n${EXTRA_REDIRECTS.join('\n')}\n`);
}

async function writeSidebarMeta(ctx) {
  // Docusaurus sidebar categories are collapsed by default; Starlight's are not.
  const dirs = new Set();
  for (const p of ctx.pageBySrc.values()) {
    if (p.kind !== 'docs') continue;
    let d = path.posix.dirname(p.srcRel);
    while (d !== 'docs' && d !== '.') {
      dirs.add(d);
      d = path.posix.dirname(d);
    }
  }
  for (const d of dirs) {
    const meta = { collapsed: true };
    if (ctx.implicitOrder.has(d)) meta.order = ctx.implicitOrder.get(d);
    for (const name of ['_category_.yml', '_category_.yaml', '_category_.json']) {
      const f = path.join(ctx.source, d, name);
      if (!existsSync(f)) continue;
      const cat = name.endsWith('.json') ? JSON.parse(await readFile(f, 'utf8')) : YAML.parse(await readFile(f, 'utf8')) ?? {};
      if (cat.label) meta.label = String(cat.label);
      if (cat.position !== undefined) meta.order = Number(cat.position);
      if (cat.collapsed === false) meta.collapsed = false;
      ctx.report.count('_category_ → _meta');
    }
    const dest = path.join(CONTENT, d, '_meta.yml');
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, YAML.stringify(meta));
  }
}

// ---------------------------------------------------------------------------

class Report {
  errors = [];
  warnings = [];
  notes = {};
  counts = {};
  brokenLinks = [];
  commentPages = [];
  error(m) {
    this.errors.push(m);
  }
  warn(m) {
    this.warnings.push(m);
  }
  note(kind, m) {
    (this.notes[kind] ??= []).push(m);
  }
  count(k) {
    this.counts[k] = (this.counts[k] ?? 0) + 1;
  }
  summary(pages) {
    return [
      `migrated ${pages.length} pages (${pages.filter((p) => p.kind === 'blog').length} blog, ${pages.filter((p) => p.kind === 'docs').length} docs)`,
      `pages with <Comments />: ${this.commentPages.length}`,
      `errors: ${this.errors.length}  warnings: ${this.warnings.length}  unresolved links: ${this.brokenLinks.length}`,
      'details: migration/migration-report.md',
    ].join('\n');
  }
  async write(file, ctx, pages) {
    const list = (xs) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '_none_');
    const md = [
      '# Migration report',
      '',
      `Generated by \`scripts/migrate.mjs\` from \`${ctx.source}\`.`,
      '',
      '## Summary',
      '',
      '```',
      this.summary(pages),
      '```',
      '',
      '## Counts',
      '',
      ...Object.entries(this.counts).sort().map(([k, v]) => `- ${k}: ${v}`),
      '',
      '## Errors',
      '',
      list(this.errors),
      '',
      '## Warnings',
      '',
      list(this.warnings),
      '',
      '## Unresolved relative links (left unchanged)',
      '',
      list(this.brokenLinks),
      '',
      '## Pages with comments (`<Comments />`)',
      '',
      list(this.commentPages.sort()),
      '',
      '## Drafts (excluded from production builds)',
      '',
      list(pages.filter((p) => p.fm.draft === true).map((p) => `${p.srcRel} → ${p.permalink}`)),
      '',
      ...Object.entries(this.notes).flatMap(([k, v]) => [`## Notes: ${k}`, '', list(v), '']),
    ].join('\n');
    await writeFile(file, md);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
