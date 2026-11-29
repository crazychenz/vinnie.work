// astro-giscus-comments: GitHub-Discussions comments (via giscus) for Astro,
// placed by a `<Comments />` tag in Markdown/MDX content. No React.
import type { AstroIntegration } from 'astro';

import { remarkGiscusComments, satteriGiscusComments } from './markdown.ts';
import { resolveOptions, type GiscusOptions } from './shared.ts';

export type { GiscusOptions } from './shared.ts';
export { FRONTMATTER_FLAG } from './markdown.ts';

export default function giscusComments(options: GiscusOptions): AstroIntegration {
  const opts = resolveOptions(options);
  return {
    name: 'astro-giscus-comments',
    hooks: {
      'astro:config:setup': ({ config, injectScript, logger }) => {
        const processor = config.markdown.processor as any;
        if (processor?.name === 'satteri' && Array.isArray(processor.options?.mdastPlugins)) {
          processor.options.mdastPlugins.push(satteriGiscusComments(opts));
        } else if (processor?.name === 'unified' && Array.isArray(processor.options?.remarkPlugins)) {
          processor.options.remarkPlugins.push(() => remarkGiscusComments(opts));
        } else {
          logger.error(
            `Unsupported markdown.processor "${processor?.name}". <${opts.tagName} /> tags will not render.`,
          );
        }

        // Defines <giscus-comments>. Tiny, and inert on pages without the element.
        const { tagName: _t, ...clientConfig } = opts;
        injectScript(
          'page',
          `import { defineGiscusComments } from 'astro-giscus-comments/client';
defineGiscusComments(${JSON.stringify(clientConfig)});`,
        );
      },
    },
  };
}
