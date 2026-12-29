import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Bingo Online',
        short_name: 'Bingo',
        description: 'Bingo online recreativo para jogar com amigos.',
        theme_color: '#101a2b',
        background_color: '#101a2b',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/(?:auth|rest|realtime|storage)\/v1(?:\/|$)/,
        ],
        globIgnores: ['**/assets/lazy/**'],
        runtimeCaching: [
          {
            urlPattern:
              /^https?:\/\/[^/]+\/(?:auth|rest|realtime|storage)\/v1(?:\/|$)/,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return undefined;
          if (id.includes('/@supabase/')) return 'supabase-vendor';
          if (id.includes('/@sentry/')) return 'sentry-vendor';
          if (id.includes('/@tanstack/')) return 'query-vendor';
          if (id.includes('/framer-motion/')) return 'motion-vendor';
          if (id.includes('/qrcode.react/')) return 'qr-vendor';
          if (id.includes('/zustand/')) return 'state-vendor';
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/scheduler/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
        chunkFileNames: (chunkInfo) =>
          chunkInfo.isDynamicEntry &&
          !chunkInfo.name.startsWith('workbox-window')
            ? 'assets/lazy/[name]-[hash].js'
            : 'assets/[name]-[hash].js',
      },
    },
  },
  test: {
    include: [
      'src/**/*.test.ts',
      'tests/**/*.test.ts',
      'tests/**/*.test.tsx',
    ],
    testTimeout: 45_000,
    hookTimeout: 60_000,
  },
});
