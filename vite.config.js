import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        // Librerías aparte: cambian poco, así el celular las guarda en caché entre versiones.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js']
        }
      }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'logo-96.webp'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,webp,png,svg}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Fotos públicas (portadas, reseñas, invitaciones): se guardan en el celular
            // y no se vuelven a descargar. Cuida la transferencia del plan gratuito.
            urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/public/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fotos',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      },
      manifest: {
        id: '/',
        name: 'Velaris · Club de lectura',
        short_name: 'Velaris',
        description: 'A las estrellas que escuchan y los sueños que se hacen realidad',
        lang: 'es',
        theme_color: '#070e1f',
        background_color: '#070e1f',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/dashboard',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'Libros', url: '/libros', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Eventos', url: '/eventos', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] }
        ]
      }
    })
  ]
})
