import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), VitePWA({
    // La nouvelle version attend un geste : jamais de rechargement surprise en pleine séance.
    registerType: 'prompt',
    includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'] },
    manifest: {
      name: 'Carnet de muscu', short_name: 'Carnet', lang: 'fr', description: 'Carnet de musculation personnel, hors ligne.',
      start_url: './', scope: './', id: './', display: 'standalone', orientation: 'portrait',
      background_color: '#f2f4f8', theme_color: '#f2f4f8',
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
  })],
  test: { include: ['tests/**/*.test.ts'] },
})
