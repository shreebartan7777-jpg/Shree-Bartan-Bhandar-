import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const now = new Date();
  const istParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const part = (type: string) =>
    istParts.find((p) => p.type === type)?.value || '00';
  const rawEnvVersion = String(process.env.VITE_APP_VERSION || '').trim();
  const appVersion = rawEnvVersion
    ? rawEnvVersion.startsWith('v') || rawEnvVersion.startsWith('V')
      ? `v${rawEnvVersion.slice(1)}`
      : `v${rawEnvVersion}`
    : `v1.${part('year')}.${part('month')}${part('day')}-${part('hour')}${part('minute')}`;
  const rawEnvCode = Number(process.env.VITE_APP_VERSION_CODE || 0);
  const appVersionCode =
    Number.isFinite(rawEnvCode) && rawEnvCode > 0 ? Math.floor(rawEnvCode) : 0;
  const appBuildDate = `${part('day')}/${part('month')}/${part('year')}`;

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __APP_VERSION_CODE__: JSON.stringify(appVersionCode),
      __APP_BUILD_DATE__: JSON.stringify(appBuildDate),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        manifestFilename: 'manifest.json',
        useCredentials: true,
        includeAssets: [
          'favicon-64x64.png',
          'sbb-apple-touch-icon.png',
          'sbb-icon-192.png',
          'sbb-icon-512.png',
          'sbb-icon-maskable-512.png',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'श्री बर्तन भंडार — खाता व कैटलॉग',
          short_name: 'श्री बर्तन',
          description:
            'श्री बर्तन भंडार (रांझी, जबलपुर) — डिजिटल खाता बही, लेन-देन स्टेटमेंट एवं बर्तन कैटलॉग',
          theme_color: '#6B1426',
          background_color: '#550A1F',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          lang: 'hi',
          icons: [
            {
              src: '/sbb-icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/sbb-icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/sbb-icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        injectManifest: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**'],
        },
        devOptions: {
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
        },
      }),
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
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
