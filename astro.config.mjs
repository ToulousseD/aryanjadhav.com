// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

/**
 * SITE_URL is the address the site is served from. It is used for canonical URLs,
 * Open Graph tags and the sitemap. Change this one line when you move to a custom domain,
 * for example 'https://aryanjadhav.in'.
 */
const SITE_URL = 'https://touloussed.github.io';

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'always',
  integrations: [mdx(), sitemap({ filter: (page) => !page.includes('/404') })],
  image: {
    responsiveStyles: true,
  },
  build: {
    inlineStylesheets: 'auto',
  },
});
