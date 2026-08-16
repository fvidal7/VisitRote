import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'VisitRote — mapa de passeios',
        short_name: 'VisitRote',
        // Sem "Rio das Ostras" e sem "juntos": este texto é o que
        // aparece no convite de instalação do PWA, igual para todo
        // mundo, e um espaço novo escolhe a própria região.
        description:
          'Marque no mapa os pontos turísticos que você já visitou e acompanhe o que ainda falta.',
        lang: 'pt-BR',
        theme_color: '#0d9488',
        background_color: '#f0fdfa',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              // Teto alto de propósito: com 500 o "baixar o mapa da
              // região" despejaria os tiles de casa para caber os da
              // viagem (a expiração é LRU). ~2000 dá para as duas.
              expiration: { maxEntries: 2000, maxAgeSeconds: 60 * 60 * 24 * 30 }
            }
          }
        ]
      }
    })
  ],
  server: { port: 5173 }
})
