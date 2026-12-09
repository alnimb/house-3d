import { defineConfig } from 'vite';

export default defineConfig({
  // On some Windows hosts esbuild cannot traverse the workspace's Chinese path
  // during dependency prebundling. Vite can serve these ESM packages directly.
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { host: '127.0.0.1', watch: { ignored: ['**/release/**', '**/tmp/**'] } },
  preview: { host: '127.0.0.1' },
});
