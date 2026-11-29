// Run with: npm test   (node --test; Node >= 22.18 strips TS types natively)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markdownToHtml, mdxToJs } from 'satteri';

import { satteriGiscusComments, remarkGiscusComments } from '../markdown.ts';
import { parseTag, placeholderHtml, resolveOptions } from '../shared.ts';

const opts = resolveOptions({ repo: 'o/r', repoId: 'R', category: 'C', categoryId: 'CI' });
const md = (src: string) => markdownToHtml(src, { mdastPlugins: [satteriGiscusComments(opts)] });
const EL = '<giscus-comments></giscus-comments>';

test('block-level tag becomes the placeholder, in place', () => {
  const { html } = md('Intro.\n\n## Comments\n\n<Comments />\n\nAfter.\n');
  assert.match(html, /<h2[^>]*>Comments<\/h2>\s*<giscus-comments><\/giscus-comments>\s*<p>After\.<\/p>/);
});

test('tag variants: no space, trailing whitespace, attribute-less', () => {
  // (`<Comments></Comments>` on one line is not a CommonMark HTML block, so it is inline.)
  for (const t of ['<Comments/>', '<Comments />   ', '<Comments  />']) {
    assert.ok(md(`x\n\n${t}\n`).html.includes(EL), t);
  }
});

test('inline code and fences mentioning the tag are untouched', () => {
  const { html } = md(
    "I've added a `<Comments />` tag.\n\n```md\n<Comments />\n```\n",
  );
  assert.ok(!html.includes('giscus-comments'), html);
});

test('tag inside a paragraph is not treated as a marker', () => {
  const { html } = md('Some text <Comments /> more text.\n');
  assert.ok(!html.includes('giscus-comments'), html);
});

test('no tag → no placeholder', () => {
  assert.ok(!md('# Title\n\nBody.\n').html.includes('giscus-comments'));
});

test('term attribute switches to specific mapping', () => {
  const { html } = md('<Comments term="blog/old-url" />\n');
  assert.ok(
    html.includes('<giscus-comments data-term="blog/old-url" data-mapping="specific"></giscus-comments>'),
    html,
  );
});

test('other HTML blocks are left alone', () => {
  const { html } = md('<div class="x">hi</div>\n\n<CommentsExtra />\n');
  assert.ok(!html.includes('giscus-comments'), html);
});

test('frontmatter flag is set when a tag is found', () => {
  const data: any = { astro: { frontmatter: {} } };
  const plugin = satteriGiscusComments(opts);
  plugin.html({ value: '<Comments />' }, { data, replaceNode() {}, parent: () => ({ type: 'root' }), sourceFormat: 'markdown' });
  assert.equal(data.astro.frontmatter.hasComments, true);
});

test('MDX: <Comments /> works without an import', () => {
  const { code } = mdxToJs('# T\n\n<Comments />\n', { mdastPlugins: [satteriGiscusComments(opts)] });
  assert.ok(code.includes('giscus-comments'), code);
  // No reference to an (unimported) Comments component remains.
  assert.ok(!code.includes('Comments,') && !code.includes('.Comments'), code);
});

test('MDX: string attributes are carried over', () => {
  const { code } = mdxToJs('<Comments term="a/b" />\n', { mdastPlugins: [satteriGiscusComments(opts)] });
  assert.ok(code.includes('"data-term": "a/b"'), code);
  assert.ok(code.includes('"data-mapping": "specific"'), code);
});

test('remark variant replaces block html nodes only', () => {
  const tree: any = {
    type: 'root',
    children: [
      { type: 'html', value: '<Comments />' },
      { type: 'paragraph', children: [{ type: 'html', value: '<Comments />' }] },
    ],
  };
  const file: any = { data: { astro: { frontmatter: {} } } };
  remarkGiscusComments(opts)(tree, file);
  assert.equal(tree.children[0].value, EL);
  assert.equal(tree.children[1].children[0].value, '<Comments />');
  assert.equal(file.data.astro.frontmatter.hasComments, true);
});

test('parseTag / placeholderHtml escape attribute values', () => {
  assert.deepEqual(parseTag(`<Comments term='x"y' />`, 'Comments'), { term: 'x"y' });
  assert.equal(placeholderHtml({ term: 'x"y', bogus: '1' }), '<giscus-comments data-term="x&quot;y" data-mapping="specific"></giscus-comments>');
});
