import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { artPlugin } from './.scripts/art.mjs';
import { releasePlugin } from './frontend/releasePlugin';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(() => {
  return {
    root: path.resolve(__dirname, 'frontend'),
    publicDir: path.resolve(__dirname, 'frontend/public'),
    plugins: [react(), tailwindcss(), artPlugin(), releasePlugin()],
    worker: { format: 'es' },
    // Discover the worker dependency before a user has selected files.
    optimizeDeps: { include: ['7z-wasm'] },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'frontend/src'),
      },
    },
    build: {
      reportCompressedSize: false,
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'react-vendor';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('pdfjs-dist')) return 'pdfjs';
            if (id.includes('pdf-lib')) return 'pdf-lib';
            if (id.includes('jszip')) return 'zip';
            if (/\/(@codemirror|codemirror|@lezer|style-mod|w3c-keyname|crelt)\//.test(id)) return 'studio-editor';
            if (id.includes('qrcode')) return 'qrcode';
            // Emoji datasets are dynamically imported on demand; keeping them
            // out of the shared vendor chunk avoids shipping ~1.5 MB to every
            // page and lets Rollup emit separate lazy chunks.
            if (id.includes('emojibase-data') || id.includes('/jsqr/')) return undefined;
            return 'vendor';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
