import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const SITE_URL = 'https://jiedianceshi2027.homes';

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'always',
  output: 'static',
  build: {
    format: 'directory',
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = page.replace(SITE_URL, '');
        if (pathname.startsWith('/quanzhan-jiansuo')) return false;
        if (pathname === '/404' || pathname === '/404/' || pathname === '/404.html') return false;
        return true;
      },
      serialize: (item) => {
        item.lastmod = '2026-12-18T15:30:00.000Z';
        return item;
      },
    }),
  ],
});
