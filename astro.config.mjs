import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://elpidazois.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  integrations: [sitemap({ filter: (page) => !decodeURI(page).includes('/εγγραφή-επιβεβαιώθηκε/') })], // noindex confirmation page
});
