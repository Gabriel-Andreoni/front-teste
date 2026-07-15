// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.mvquiosques.com.br',
  trailingSlash: 'ignore',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    format: 'directory',
  },
  // redirects that existed on the WordPress site
  redirects: {
    '/quiosques/casas-na-arvore': '/casas-na-arvore/',
    '/quiosques/playgrounds': '/playgrounds/',
    '/projetos': '/projetos-deck-de-madeira/',
  },
});