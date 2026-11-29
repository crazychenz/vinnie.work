# astro-giscus-comments

[giscus](https://giscus.app) comments (GitHub Discussions) for Astro. A `<Comments />` tag in Markdown or MDX content places the widget. It uses **no React and no runtime dependencies**.

```js
// astro.config.mjs
import giscusComments from 'astro-giscus-comments';

export default defineConfig({
  trailingSlash: 'never', // giscus keys threads on location.pathname, slash included
  integrations: [
    starlight({ /* … */ }),
    giscusComments({
      repo: 'owner/repo',
      repoId: '…',
      category: 'Comments',
      categoryId: '…',
      mapping: 'pathname', // default
      inputPosition: 'top',
      themes: { light: 'light', dark: 'dark' }, // giscus theme per Starlight mode
      // host: 'https://giscus.example.com',     // self-hosted giscus
    }),
  ],
});
```

In content:

```md
## Comments

<Comments />
```

## How it works

- **At build time,** a Markdown plugin replaces a **block-level** `<Comments />` tag with a `<giscus-comments>` placeholder at the same position. The tag must stand on a line of its own. The plugin supports both of Astro's Markdown processors: Sätteri, which is the default in Astro 7, and unified/remark. A mention inside inline code, a code fence or a paragraph is left alone. In MDX no import is needed, because the tag is replaced before it is compiled as a component. A page that has the tag gets `hasComments: true` in `remarkPluginFrontmatter`.
- **In the browser,** `<giscus-comments>` is a light-DOM custom element. When it nears the viewport it inserts giscus's own `client.js` embed into a `.giscus` container, and that embed creates the iframe. A `MutationObserver` on `<html data-theme>` sends `setConfig({ theme })` to the iframe, so the widget follows Starlight's theme switch.
- **Per-tag overrides** are available as attributes: `term`, `mapping`, `category`, `categoryId`, `inputPosition`, `lang`, `strict` and `reactionsEnabled`. A `term` on its own implies `mapping="specific"`. This lets a page that moved keep its old discussion: `<Comments term="blog/old-url" />`.
- `Comments.astro` is the same placeholder as a component, for `.astro` pages.

As with giscus itself, only one widget per page is supported.

## Tests

`npm test`, run from the site root, runs the plugin through the real Sätteri engine.
