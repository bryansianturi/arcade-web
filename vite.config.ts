import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs, so the build works under any GitHub Pages path.
  base: './',
  // Tests only import components, so they need no stylesheets.
  plugins: [svelte({ emitCss: !process.env.VITEST })],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
