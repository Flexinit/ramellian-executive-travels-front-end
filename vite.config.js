import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { googleFontsUrl } from './src/theme/fonts.js';
import seo from './vite-plugins/seo.js';
import { devBackend } from './vite-plugins/devBackend.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Puts the Google Fonts link for src/theme/fonts.js into index.html, where `<!-- app-fonts -->` stands. */
function appFonts() {
  const tags = [
    '<link rel="preconnect" href="https://fonts.googleapis.com" />',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    `<link rel="stylesheet" href="${googleFontsUrl()}" />`,
  ].join('\n    ');
  return { name: 'app-fonts', transformIndexHtml: (html) => html.replace('<!-- app-fonts -->', tags) };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // `npm run dev` forwards API, media and Swagger requests to whichever backend in DEV_API_PROXY_TARGET (a
  // comma-separated list, in order of preference) is answering, switching by itself (vite-plugins/devBackend.js).
  const backend = devBackend(env.DEV_API_PROXY_TARGET);
  return {
    // seo(): per-page HTML, sitemap.xml, robots.txt, llms.txt after each build (vite-plugins/seo.js).
    plugins: [react(), appFonts(), backend.plugin, seo({ apiBase: env.SEO_API_URL || env.VITE_API_BASE_URL })],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      proxy: backend.proxy,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov', 'html'],
        thresholds: {
          lines: 80,
          branches: 80,
          functions: 80,
          statements: 80,
        },
        exclude: [
          'node_modules/**',
          'src/test/**',
          'src/mocks/**',
          'src/main.jsx',
          '**/*.config.*',
          '**/index.js',
        ],
      },
      include: ['src/**/*.test.{js,jsx}', 'vite-plugins/**/*.test.js'],
      exclude: ['node_modules/**', 'dist/**'],
      testTimeout: 15000,
    },
  };
});
