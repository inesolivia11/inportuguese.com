import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

// Pages are prerendered (static) by default; API routes and the student area
// opt in to on-demand rendering with `export const prerender = false`.
export default defineConfig({
  site: 'https://inportuguese.com',
  adapter: cloudflare({ imageService: 'passthrough' }),
  vite: { plugins: [tailwindcss()] },
});
