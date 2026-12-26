import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Only the app shell is cached. Family data gets its own encrypted-at-rest handling in Milestone 1.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], navigateFallback: '/index.html' },
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'MyLife OS',
        short_name: 'MyLife',
        description: 'Your family’s private life organiser.',
        start_url: '/',
        display: 'standalone',
        background_color: '#F5F5F2',
        theme_color: '#F5F5F2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
