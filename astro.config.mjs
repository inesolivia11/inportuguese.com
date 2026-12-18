import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
// Static preview build for now; the Cloudflare adapter is added when the
// student area, checkout and dashboard (server routes) are wired up.
export default defineConfig({
  site: 'https://inportuguese.com',
  vite: { plugins: [tailwindcss()] },
});
