//
// Deploy-specific values live here, not in astro.config.mjs, so the project
// can move (repo path, host) without code changes. Every value can be
// overridden by an environment variable — see .env.example.
import { loadEnv } from 'vite';

const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), ''), ...process.env };
const pick = (name, fallback) => (env[name] !== undefined ? env[name] : fallback);

export const site = {
  title: 'Vinnie dot Work',
  /** Canonical origin; used for RSS, sitemap and canonical URLs. */
  siteUrl: pick('SITE_URL', 'https://www.vinnie.work'),
  /**
   * Base for "Edit this page" links. Starlight appends the file path relative
   * to the project root (e.g. `src/content/docs/blog/...md`), so this must end
   * at the project directory inside the repo, with a trailing slash:
   *   EDIT_URL_BASE=https://github.com/crazychenz/vinnie.work/edit/trunk/new_website/
   * Empty (the default) disables the edit links.
   */
  editUrlBase: pick('EDIT_URL_BASE', ''),
  repoUrl: pick('REPO_URL', 'https://github.com/crazychenz/vinnie.work'),
  copyright: `Copyright © ${new Date().getFullYear()} Vincent Agriesti.`,
  /** Top navigation links (Docusaurus navbar parity). Journal returns with D3. */
  nav: [
    { label: 'Blog', href: '/blog' },
    { label: 'Inform', href: '/docs/Inform' },
    { label: 'Stream', href: '/docs/Stream' },
    { label: 'About', href: '/about' },
  ],
};

/** giscus settings (from the old src/components/Comments). */
export const giscus = {
  repo: pick('GISCUS_REPO', 'crazychenz/vinnie.work'),
  repoId: pick('GISCUS_REPO_ID', 'MDEwOlJlcG9zaXRvcnkyODA4NjUxNzg='),
  category: pick('GISCUS_CATEGORY', 'vinnie.work Comments'),
  categoryId: pick('GISCUS_CATEGORY_ID', 'DIC_kwDOEL2pms4CRl9t'),
  host: pick('GISCUS_HOST', 'https://giscus.app'),
  mapping: 'pathname',
  reactionsEnabled: true,
  emitMetadata: false,
  inputPosition: 'top',
  lang: 'en',
  loading: 'lazy',
  themes: { light: 'light', dark: 'dark' },
};
