// Build-time Markdown plugins: replace a block-level `<Comments />` tag with
// the `<giscus-comments>` placeholder, exactly where the tag sits.
//
// Only *block-level* raw HTML (mdast `html`) and MDX flow JSX
// (`mdxJsxFlowElement`) nodes are matched, so the tag written inside inline
// code, a code fence or mid-paragraph is left alone.
//
// Two engines are supported: Sätteri (Astro 7's default `markdown.processor`)
// and unified/remark.

import { parseTag, placeholderHtml, type ResolvedGiscusOptions } from './shared.ts';

/** Front matter key set on pages that render comments (readable via `remarkPluginFrontmatter`). */
export const FRONTMATTER_FLAG = 'hasComments';

interface MdxAttr {
  type: string;
  name?: string;
  value?: unknown;
}

function jsxAttrs(attributes: readonly MdxAttr[] = []): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const a of attributes) {
    if (a.type !== 'mdxJsxAttribute' || !a.name) return null; // spread etc.: not ours to guess
    if (a.value == null) out[a.name] = 'true';
    else if (typeof a.value === 'string') out[a.name] = a.value;
    else if (typeof a.value === 'object' && a.value && 'value' in a.value) {
      // Expression attribute such as term={"x"}: accept plain string literals only.
      const lit = /^\s*(?:"([^"]*)"|'([^']*)')\s*$/.exec(String((a.value as { value: unknown }).value));
      if (!lit) return null;
      out[a.name] = lit[1] ?? lit[2];
    } else return null;
  }
  return out;
}

/** Parents whose children are blocks; an `html` node anywhere else is inline. */
const BLOCK_PARENTS = new Set([
  'root', 'blockquote', 'listItem', 'footnoteDefinition', 'containerDirective', 'mdxJsxFlowElement',
]);

/** Sätteri can't put raw HTML into MDX output; it re-parses `raw` instead. */
function replacement(html: string, sourceFormat: string) {
  return sourceFormat === 'mdx' ? { raw: html, mdxExpressions: false } : { type: 'html', value: html };
}

function markFrontmatter(data: any) {
  const fm = data?.astro?.frontmatter;
  if (fm && typeof fm === 'object') fm[FRONTMATTER_FLAG] = true;
}

/** Sätteri mdast plugin (same shape `defineMdastPlugin` returns). */
export function satteriGiscusComments(opts: ResolvedGiscusOptions) {
  return {
    name: 'astro-giscus-comments',
    html(node: { value: string }, ctx: any) {
      const attrs = parseTag(node.value, opts.tagName);
      if (!attrs) return;
      if (!BLOCK_PARENTS.has(ctx.parent(node)?.type)) return; // inline: not a marker
      markFrontmatter(ctx.data);
      ctx.replaceNode(node, replacement(placeholderHtml(attrs), ctx.sourceFormat));
    },
    mdxJsxFlowElement(node: { name: string | null; attributes: MdxAttr[]; children: unknown[] }, ctx: any) {
      if (node.name !== opts.tagName) return;
      const attrs = jsxAttrs(node.attributes);
      if (!attrs) {
        ctx.report({ message: `<${opts.tagName}> only accepts string attributes`, node, severity: 'warning' });
        return;
      }
      markFrontmatter(ctx.data);
      ctx.replaceNode(node, replacement(placeholderHtml(attrs), ctx.sourceFormat));
    },
  };
}

/** remark plugin, for projects using `unified()` as the Markdown processor. */
export function remarkGiscusComments(opts: ResolvedGiscusOptions) {
  return (tree: any, file: any) => {
    const walk = (parent: any) => {
      const children = parent.children;
      if (!Array.isArray(children)) return;
      for (let i = 0; i < children.length; i++) {
        const node = children[i];
        let attrs: Record<string, string> | null = null;
        if (node.type === 'html') attrs = parseTag(node.value, opts.tagName);
        else if (node.type === 'mdxJsxFlowElement' && node.name === opts.tagName) attrs = jsxAttrs(node.attributes);
        if (attrs) {
          markFrontmatter(file.data);
          children[i] = { type: 'html', value: placeholderHtml(attrs), position: node.position };
        } else if (BLOCK_PARENTS.has(node.type)) {
          // Only descend into block containers: html inside a paragraph is inline.
          walk(node);
        }
      }
    };
    walk(tree);
  };
}
