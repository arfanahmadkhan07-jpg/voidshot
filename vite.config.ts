import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-raw-importmap-html',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const reqPath = (req.url || '/').split('?')[0];
            if (reqPath === '/' || reqPath === '/index.html') {
              const html = fs.readFileSync(path.resolve(import.meta.dirname, 'index.html'), 'utf-8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.end(html);
              return;
            }
            if (/^\/[a-zA-Z0-9_-]+\.(js|css)$/.test(reqPath)) {
              const filePath = path.resolve(import.meta.dirname, reqPath.slice(1));
              if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
                const content = fs.readFileSync(filePath, 'utf-8');
                const contentType = reqPath.endsWith('.css')
                  ? 'text/css; charset=utf-8'
                  : 'application/javascript; charset=utf-8';
                res.statusCode = 200;
                res.setHeader('Content-Type', contentType);
                res.setHeader('Cache-Control', 'no-store');
                res.end(content);
                return;
              }
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rolldownOptions: {
        external: ['three', /^three\/addons\//],
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
