import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // `--mode funds` builds the separate Regional Office funds app (see src/appVariant.ts).
  const funds = mode === 'funds';
  // The funds app has its own icons (public/funds/), made by desktop/icons/make-icons.py
  const iconDir = funds ? 'funds/' : '';
  // Version shown in the app: desktop/package.json "version" (Region VI) or "fundsVersion" (funds)
  const desktopPkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'desktop/package.json'), 'utf8'));
  const appVersion: string = (funds ? desktopPkg.fundsVersion : desktopPkg.version) || '';
  const appTitle = funds ? 'DepEd Regional Office VI Fund Statements' : 'DepEd Region VI Financial Statement System';
  const appDescription = funds
    ? 'Financial statements of each fund of DepEd Regional Office VI (Regular, Provident, RELC, Trust), and the Regional Office consolidated across its funds.'
    : 'Consolidated Detailed Statement of Financial Position and Divisional Financial Statements manager for DepEd Regional Office VI and its Schools Division Offices.';
  return {
    build: { outDir: funds ? 'dist-funds' : 'dist' },
    // Which GitHub build made this copy of the app (used by Settings → Check for updates)
    define: {
      __APP_BUILD_ID__: JSON.stringify(process.env.GITHUB_RUN_ID || ''),
      __APP_BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __APP_VERSION__: JSON.stringify(appVersion),
      // Where the installers are published (the public download project once it is set up)
      __APP_RELEASES_REPO__: JSON.stringify(process.env.RELEASES_REPO || 'michaelalim/Revamped-version'),
      __APP_UPDATES_REPO__: JSON.stringify(process.env.UPDATES_REPO || ''),
    },
    plugins: [
      {
        name: 'app-variant-html',
        transformIndexHtml: (html: string) =>
          funds
            ? html
                .replaceAll('DepEd Region VI Financial Statement System', appTitle)
                .replace('href="/apple-touch-icon.png"', 'href="/funds/apple-touch-icon.png"')
                .replace('content="DepEd RO6 FS"', 'content="DepEd RO6 Funds"')
                .replaceAll(
                  'Consolidated Detailed Statement of Financial Position and Divisional Financial Statements manager for DepEd Regional Office VI and its Schools Division Offices.',
                  appDescription
                )
            : html,
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'deped-logo.svg',
          `${iconDir}apple-touch-icon.png`,
          `${iconDir}pwa-192x192.png`,
          `${iconDir}pwa-512x512.png`,
          `${iconDir}pwa-maskable-512x512.png`,
        ],
        manifest: {
          id: '/',
          name: appTitle,
          short_name: funds ? 'DepEd RO6 Funds' : 'DepEd RO6 FS',
          description: appDescription,
          theme_color: '#0f2744',
          background_color: '#0f2744',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: `/${iconDir}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `/${iconDir}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `/${iconDir}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: funds ? 3001 : 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
