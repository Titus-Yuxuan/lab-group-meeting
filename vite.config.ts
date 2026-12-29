import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import siteConfig from './site.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function normalizeBase(b: string) {
  let out = b || '/';
  if (!out.startsWith('/')) out = '/' + out;
  if (!out.endsWith('/')) out = out + '/';
  return out;
}

const base = normalizeBase(siteConfig.base);

export default defineConfig({
  base,
  publicDir: 'docs/public',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'lab-meta-and-spa-404',
      transformIndexHtml(html) {
        const robots = siteConfig.privateMode
          ? '\n    <meta name="robots" content="noindex, nofollow" />'
          : '';
        return html
          .replace('<!--__LAB_TITLE__-->', siteConfig.shortName.zh)
          .replace('<!--__LAB_DESC__-->', siteConfig.description.zh)
          .replace('<!--__LAB_ROBOTS__-->', robots);
      },
      closeBundle() {
        const outDir = path.resolve(__dirname, 'dist');
        const idx = path.join(outDir, 'index.html');
        const notFound = path.join(outDir, '404.html');
        if (fs.existsSync(idx)) {
          fs.copyFileSync(idx, notFound);
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@config': path.resolve(__dirname, 'site.config.mjs'),
      '@data': path.resolve(__dirname, 'data'),
      '@generated': path.resolve(__dirname, 'docs/.vitepress/.generated'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
