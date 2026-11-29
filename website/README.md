# vinnie.work (Astro + Starlight)

This is the Starlight version of the vinnie.work site. It replaces the Docusaurus site in `../website`. See [PLAN.md](PLAN.md) for the design and the decisions behind it.

## Commands

Run these from this directory:

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies. Needs Node ≥ 22.22; see "Versions" below. |
| `npm run dev` | Starts the dev server at http://localhost:4321. |
| `npm run build` | Checks that React is not installed, then builds the production site to `dist/`. The build fails if any internal link is broken. |
| `npm run preview` | Serves `dist/` locally. |
| `npm test` | Runs the unit tests for the `<Comments />` Markdown plugin. |
| `npm run verify` | Run after `build`. Checks that every old sitemap URL still resolves and that comments appear on exactly the pages whose source has `<Comments />`. |
| `npm run migrate` | Regenerates the content from `../website`. See the next section. |
| `scripts/update_gods.sh` | Syncs `docs/GitOpsDrivenStack` from the lab system manual. |

## Content

- `src/content/docs/blog/**` holds the blog (starlight-blog), served at `/blog/<slug>`.
- `src/content/docs/docs/**` holds the docs, served at `/docs/...`.
- `src/content/docs/about.mdx` is maintained by hand.
- `public/` holds static files. `public/files/**` holds non-image files (PDFs, sources and so on) that pages link to.

### The migration is repeatable, until cutover

`npm run migrate` (`scripts/migrate.mjs`) **wipes and regenerates** `src/content/docs/{blog,docs}` and `public/` from `../website`. It only reads `../website` and never writes to it. While the old site is still the one being edited, re-run it to pick up new posts. Once you start editing content here, stop running the migration, or your edits will be overwritten.

`migration/url-manifest.json` maps every old source file to its published URL. It was taken from a Docusaurus build of a scratch copy of the site. To regenerate it:

```sh
rsync -a --exclude node_modules --exclude build --exclude .docusaurus ../website/ /tmp/docu/
(cd /tmp/docu && npm ci && npx docusaurus build)
node scripts/url-manifest.mjs --docusaurus /tmp/docu
```

Every run writes `migration/migration-report.md`, which lists conversions, warnings, drafts, the pages that have comments, and any links it could not resolve.

### Writing content

- **Blog posts** need `title`, `date` and `slug`. Put `<!-- excerpt -->` where the blog index should cut the post off.
- **Comments:** put `<Comments />` on a line of its own, with blank lines around it, wherever the giscus widget should appear. It works in `.md` and `.mdx` and needs no import. A page without the tag gets no comments. Use `<Comments term="blog/old-path" />` to attach a page to the discussion of an older URL.
- **Asides** are written `:::note`, `:::tip`, `:::caution` or `:::danger`, with an optional title in brackets: `:::danger[Incomplete]`.
- **Sidebar:** `sidebar: { order, label }` in a page's front matter. Each directory has a `_meta.yml` (`label`, `order`, `collapsed`).
- **Full-width pages:** `fullWidth: true` in front matter. Such a page is always full width; on it the header's width toggle shows as pressed and disabled.

## Layout and the width toggle

- At normal width, the left sidebar, the content (45rem) and the "On this page" column sit side by side, left-justified, inside a frame of fixed width that is centred in the window. On screens narrower than the frame (~1368px) it fills the window. Full width (the toggle, or a `fullWidth` page) makes the frame span the whole window. The header contents line up with the frame.
- The button next to the theme select switches between normal width (45rem) and full width. The choice is stored in `localStorage` (`vw-width`) and applied before first paint by an inline script in `astro.config.mjs` → `head`.
- The pieces: `src/components/WidthToggle.astro`, the `ThemeSelect` override, and the "Layout" block in `src/styles/custom.css`. The CSS overrides Starlight's layered layout rules without `!important`.

## Configuration (`site.config.mjs`, `.env`)

Deploy-specific values live in `site.config.mjs`, and each one can be overridden by an environment variable (see `.env.example`):

| Variable | Default | Notes |
|---|---|---|
| `EDIT_URL_BASE` | *(empty: no edit links)* | Enables "Edit page" links. Point it at **this project's directory** in the repo, ending in `/`, e.g. `https://github.com/crazychenz/vinnie.work/edit/trunk/new_website/`. |
| `SITE_URL` | `https://www.vinnie.work` | Used for RSS, the sitemap and canonical URLs. |
| `REPO_URL` | `https://github.com/crazychenz/vinnie.work` | The GitHub icon in the header. |
| `GISCUS_*` | the old site's values | Repo, category, IDs and host for comments. |

**Moving this project:** nothing depends on its location on disk. After moving it, set `EDIT_URL_BASE` to the new repo path. `npm run migrate` looks for `../website` by default; pass `--source <path>` if that's no longer the right place.

## Comments

Comments use giscus (GitHub Discussions in `crazychenz/vinnie.work`, category "vinnie.work Comments") through the local integration [`packages/astro-giscus-comments`](packages/astro-giscus-comments/README.md). It uses no React. Threads are keyed by URL path, exactly as on the old site, so existing discussions stay attached to their posts. `trailingSlash: 'never'` in `astro.config.mjs` is part of that: **don't change it**, because a trailing slash would change every thread key.

## Deploying

`dist/` is a static site in `<path>/index.html` form. `public/_redirects` carries over the old Gatsby redirects plus `/blog/page/N` → `/blog/N`, `/blog/archive` → `/blog`, `/blog/atom.xml` → `/blog/rss.xml` and `/markdown-page` → `/blog`. This format is read by Netlify and Cloudflare Pages. For other hosts, Astro also writes HTML redirect pages for `/` and the blog pagination URLs.

## Versions

Astro is pinned to **7.4.1**, the newest release that supports the installed Node 22.22.0; Astro ≥ 7.4.2 needs Node ≥ 22.23.4. After upgrading Node (e.g. `nvm install 22`), bump `astro` and re-run `npm run build && npm run verify`.
