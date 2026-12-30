import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import siteConfig from './site.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isOffline = process.env.OFFLINE_PREVIEW === 'true';
const outDir = isOffline
  ? path.resolve(process.env.OFFLINE_OUT_DIR || path.resolve(__dirname, '../site-preview/lab-site'))
  : 'dist';

function normalizeBase(b: string) {
  let out = b || '/';
  if (!out.startsWith('/')) out = '/' + out;
  if (!out.endsWith('/')) out = out + '/';
  return out;
}

const base = isOffline ? './' : normalizeBase(siteConfig.base);

export default defineConfig({
  base,
  publicDir: 'docs/public',
  define: {
    __LAB_OFFLINE__: JSON.stringify(isOffline),
    __LAB_SUBMIT_ENDPOINT__: JSON.stringify(process.env.SUBMIT_ENDPOINT || ''),
    __LAB_PRIVATE_MODE__: JSON.stringify(
      String(process.env.PRIVATE_MODE || '').toLowerCase() === 'true',
    ),
    __LAB_SITE_BASE__: JSON.stringify(process.env.SITE_BASE || ''),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'lab-meta-and-spa-404',
      transformIndexHtml(html) {
        const robots =
          siteConfig.privateMode || isOffline
            ? '\n    <meta name="robots" content="noindex, nofollow" />'
            : '';
        return html
          .replace('<!--__LAB_TITLE__-->', siteConfig.shortName.zh)
          .replace('<!--__LAB_DESC__-->', siteConfig.description.zh)
          .replace('<!--__LAB_ROBOTS__-->', robots);
      },
      closeBundle() {
        const resolvedOut = path.isAbsolute(outDir) ? outDir : path.resolve(__dirname, outDir);
        const idx = path.join(resolvedOut, 'index.html');
        if (!fs.existsSync(idx)) return;

        if (!isOffline) {
          fs.copyFileSync(idx, path.join(resolvedOut, '404.html'));
          return;
        }

        // For true zero-server file:// offline preview: inline built CSS & classic IIFE JS
        let html = fs.readFileSync(idx, 'utf-8');
        let inlinedAppScript = '';
        html = html.replace(
          /<link[^>]+rel="stylesheet"[^>]+href="\.\/([^"]+)"[^>]*\/?>/gi,
          (_, rel) => {
            const f = path.join(resolvedOut, rel);
            if (!fs.existsSync(f)) return '';
            const css = fs.readFileSync(f, 'utf-8');
            return `<style>${css}</style>`;
          },
        );
        html = html.replace(
          /<script[^>]+src="\.\/([^"]+)"[^>]*><\/script>/gi,
          (_, rel) => {
            const f = path.join(resolvedOut, rel);
            if (!fs.existsSync(f)) return '';
            const js = fs.readFileSync(f, 'utf-8').replace(/<\/script>/gi, '<\\/script>');
            inlinedAppScript = `<script>${js}</script>`;
            return '';
          },
        );
        if (inlinedAppScript) {
          html = html.replace('</body>', () => `${inlinedAppScript}\n  </body>`);
        }
        fs.writeFileSync(idx, html, 'utf-8');
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@config': path.resolve(__dirname, 'site.config.mjs'),
      '@data': path.resolve(__dirname, 'data'),
      '@generated': path.resolve(__dirname, '.generated'),
    },
  },
  build: {
    outDir,
    emptyOutDir: true,
    ...(isOffline
      ? {
          cssCodeSplit: false,
          assetsInlineLimit: 100000000,
          rollupOptions: {
            output: {
              format: 'iife',
              inlineDynamicImports: true,
              entryFileNames: 'assets/app.js',
              assetFileNames: 'assets/[name][extname]',
            },
          },
        }
      : {}),
  },
});
