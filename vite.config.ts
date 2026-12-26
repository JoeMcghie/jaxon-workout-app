/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

// BASE_PATH lets the same code run at the root of a domain (Netlify, `npm run dev`)
// or under a sub-folder such as https://<you>.github.io/<repo>/ (GitHub Pages).
// The GitHub Actions workflow sets it for you.
const preview = process.env.PREVIEW === '1';
const base = preview ? './' : (process.env.BASE_PATH ?? '/');

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0'),
    'import.meta.env.VITE_PREVIEW': JSON.stringify(preview ? '1' : ''),
  },
  // `npm run build:preview` makes a try-it build with sample data and no offline support.
  ...(preview && {
    resolve: { alias: { 'virtual:pwa-register/react': fileURLToPath(new URL('src/preview/pwa-stub.ts', import.meta.url)) } },
    build: { outDir: 'dist-preview' },
  }),
  plugins: [
    react(),
    preview && {
      name: 'preview-title',
      transformIndexHtml: (html: string) =>
        html.replace(
          '<title>Jaxon Training</title>',
          '<title>Jaxon Training preview</title>\n    <meta name="claude:search" content="A phone-style soccer training app for a teen player, shown with sample data. Tabs for today, a calendar of training and matches, workouts, an exercise library and progress charts. Start a session to log sets with a rest timer. Similar to a gym log or workout tracker." />',
        ),
    },
    !preview && VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Jaxon Training',
        short_name: 'Training',
        description: 'Soccer training log: plan, train, track.',
        theme_color: '#0b6e4f',
        background_color: '#000000',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wav}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    alias: { 'virtual:pwa-register/react': fileURLToPath(new URL('src/preview/pwa-stub.ts', import.meta.url)) },
  },
});
