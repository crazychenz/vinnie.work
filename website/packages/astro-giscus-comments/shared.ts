// Shared by the build-time Markdown plugins and the browser client.

/** Options accepted by the integration. Mirrors the giscus `data-*` options. */
export interface GiscusOptions {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  /** giscus discussion mapping. Default `pathname`. */
  mapping?: 'pathname' | 'url' | 'title' | 'og:title' | 'specific' | 'number';
  /** Only for mapping `specific` / `number`. Usually set per tag instead. */
  term?: string;
  strict?: boolean;
  reactionsEnabled?: boolean;
  emitMetadata?: boolean;
  inputPosition?: 'top' | 'bottom';
  lang?: string;
  /** `lazy` defers the iframe until it nears the viewport. Default `lazy`. */
  loading?: 'lazy' | 'eager';
  /** Origin serving giscus (`client.js` and the widget). Change to self-host. */
  host?: string;
  /** giscus theme names to use for Starlight's light and dark modes. */
  themes?: { light: string; dark: string };
  /** The content tag that marks where comments go. Default `Comments`. */
  tagName?: string;
  /** id of the giscus container (giscus appends `#id` to the backlink). */
  containerId?: string;
}

export type ResolvedGiscusOptions = Required<Omit<GiscusOptions, 'term'>> & { term?: string };

export function resolveOptions(o: GiscusOptions): ResolvedGiscusOptions {
  for (const k of ['repo', 'repoId', 'category', 'categoryId'] as const) {
    if (!o[k]) throw new Error(`[astro-giscus-comments] missing required option "${k}"`);
  }
  return {
    mapping: 'pathname',
    strict: false,
    reactionsEnabled: true,
    emitMetadata: false,
    inputPosition: 'bottom',
    lang: 'en',
    loading: 'lazy',
    host: 'https://giscus.app',
    themes: { light: 'light', dark: 'dark' },
    tagName: 'Comments',
    containerId: 'comments',
    ...o,
    host: (o.host ?? 'https://giscus.app').replace(/\/+$/, ''),
  };
}

/** The custom element the content tag is turned into. */
export const ELEMENT = 'giscus-comments';

/**
 * Attributes a tag may carry to override options for that one instance,
 * e.g. `<Comments term="/blog/old-url" />`. Maps tag attribute → data-* name.
 */
export const INSTANCE_ATTRS: Record<string, string> = {
  term: 'term',
  mapping: 'mapping',
  category: 'category',
  categoryId: 'category-id',
  inputPosition: 'input-position',
  lang: 'lang',
  strict: 'strict',
  reactionsEnabled: 'reactions-enabled',
};

const escapeAttr = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** HTML that replaces a `<Comments />` tag. A `term` implies `specific` mapping. */
export function placeholderHtml(attrs: Record<string, string>): string {
  const a: Record<string, string> = { ...attrs };
  if (a.term && !a.mapping) a.mapping = 'specific';
  const data = Object.entries(a)
    .filter(([k]) => k in INSTANCE_ATTRS)
    .map(([k, v]) => ` data-${INSTANCE_ATTRS[k]}="${escapeAttr(String(v))}"`)
    .join('');
  return `<${ELEMENT}${data}></${ELEMENT}>`;
}

/**
 * Parse a raw-HTML Markdown node. Returns the tag's attributes when the node is
 * exactly one `<Comments ... />` (or `<Comments ...></Comments>`) tag, else null.
 */
export function parseTag(html: string, tagName: string): Record<string, string> | null {
  const re = new RegExp(
    `^\\s*<${tagName}((?:\\s+[A-Za-z][\\w-]*(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|\\{\\s*(?:"[^"]*"|'[^']*')\\s*\\}))?)*)\\s*(?:\\/>|>\\s*<\\/${tagName}>)\\s*$`,
  );
  const m = re.exec(html);
  if (!m) return null;
  const attrs: Record<string, string> = {};
  const attrRe = /([A-Za-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)')\s*\}))?/g;
  for (const a of m[1].matchAll(attrRe)) attrs[a[1]] = a[2] ?? a[3] ?? a[4] ?? a[5] ?? 'true';
  return attrs;
}
