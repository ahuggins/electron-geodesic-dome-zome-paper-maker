import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// Hot reload starts from an inline script, which the app's security policy blocks.
// This loosens the policy for the dev server only; builds keep the strict one.
const allowHotReload: Plugin = {
  name: 'allow-hot-reload',
  apply: 'serve',
  transformIndexHtml: (html) =>
    html.replace("default-src 'self';", "default-src 'self'; script-src 'self' 'unsafe-inline';"),
};

export default defineConfig({
  root: 'src/renderer',
  base: './',
  plugins: [react(), tailwindcss(), allowHotReload],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src/renderer') } },
  build: { outDir: '../../dist', emptyOutDir: true },
});
