import { defineConfig } from 'vite';

// BASE_URL: "/" for a subdomain (conf.oioi-academy.com), "/conferences/" for a subpath.
const base = (() => {
  let b = process.env.BASE_URL || '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b += '/';
  return b;
})();

export default defineConfig({
  base,
  define: {
    __SITE_URL__: JSON.stringify(process.env.SITE_URL || 'https://conf.oioi-academy.com/'),
    __REPO_URL__: JSON.stringify(process.env.REPO_URL || 'https://github.com/2023anita/oioi-confmap'),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    // Subpath builds land in dist/<subpath>/ so that dist/ can be deployed as-is (see DEPLOY.md).
    outDir: base === '/' ? 'dist' : `dist${base}`.replace(/\/$/, ''),
    emptyOutDir: true,
    target: 'es2020',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: { maplibre: ['maplibre-gl'] },
      },
    },
  },
  server: { port: 5173 },
});
