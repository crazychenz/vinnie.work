// Browser side: the <giscus-comments> custom element.
//
// It renders giscus by inserting the stock `client.js` embed from the giscus
// host — vanilla JS, no framework — into a `.giscus` container inside itself,
// and keeps the giscus theme in step with Starlight's light/dark switch.
//
// Light DOM only (no Shadow DOM): giscus locates its container with
// `document.querySelector('.giscus')`. Like giscus itself, only one widget per
// page is supported.

import { ELEMENT, type ResolvedGiscusOptions } from './shared.ts';

type ClientConfig = Pick<
  ResolvedGiscusOptions,
  | 'repo' | 'repoId' | 'category' | 'categoryId' | 'mapping' | 'term' | 'strict'
  | 'reactionsEnabled' | 'emitMetadata' | 'inputPosition' | 'lang' | 'loading'
  | 'host' | 'themes' | 'containerId'
>;

const bool = (v: boolean | string | undefined) => (v === true || v === 'true' || v === '1' ? '1' : '0');

function currentTheme(cfg: ClientConfig): string {
  // Starlight sets data-theme="light" | "dark" on <html>.
  return document.documentElement.dataset.theme === 'light' ? cfg.themes.light : cfg.themes.dark;
}

export function defineGiscusComments(cfg: ClientConfig) {
  if (customElements.get(ELEMENT)) return;

  class GiscusComments extends HTMLElement {
    #observer?: IntersectionObserver;
    #loaded = false;

    connectedCallback() {
      if (this.#loaded) return;
      if (cfg.loading === 'lazy' && 'IntersectionObserver' in window) {
        this.#observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              this.#observer?.disconnect();
              this.#load();
            }
          },
          { rootMargin: '600px 0px' },
        );
        this.#observer.observe(this);
      } else {
        this.#load();
      }
    }

    disconnectedCallback() {
      this.#observer?.disconnect();
    }

    #load() {
      this.#loaded = true;
      const d = this.dataset;
      const container = document.createElement('div');
      container.className = 'giscus';
      container.id = cfg.containerId;

      const s = document.createElement('script');
      s.src = `${cfg.host}/client.js`;
      s.async = true;
      s.crossOrigin = 'anonymous';
      const attrs: Record<string, string | undefined> = {
        repo: cfg.repo,
        repoId: cfg.repoId,
        category: d.category ?? cfg.category,
        categoryId: d.categoryId ?? cfg.categoryId,
        mapping: d.mapping ?? cfg.mapping,
        term: d.term ?? cfg.term,
        strict: bool(d.strict ?? cfg.strict),
        reactionsEnabled: bool(d.reactionsEnabled ?? cfg.reactionsEnabled),
        emitMetadata: bool(cfg.emitMetadata),
        inputPosition: d.inputPosition ?? cfg.inputPosition,
        theme: currentTheme(cfg),
        lang: d.lang ?? cfg.lang,
        loading: cfg.loading === 'lazy' ? 'lazy' : undefined,
      };
      for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== '') s.dataset[k] = v;

      this.replaceChildren(container, s);
    }
  }

  customElements.define(ELEMENT, GiscusComments);

  // Theme sync: tell every giscus iframe when Starlight's theme changes.
  new MutationObserver(() => {
    const theme = currentTheme(cfg);
    for (const frame of document.querySelectorAll<HTMLIFrameElement>('iframe.giscus-frame')) {
      frame.contentWindow?.postMessage({ giscus: { setConfig: { theme } } }, cfg.host);
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
