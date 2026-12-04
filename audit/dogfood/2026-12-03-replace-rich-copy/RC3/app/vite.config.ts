import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5663, strictPort: true },
  preview: { port: 5663, strictPort: true },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        minNext: resolve(__dirname, 'min-next.html'),
        twUnlayered: resolve(__dirname, 'tw-unlayered.html'),
        twLayer: resolve(__dirname, 'tw-layer.html'),
      },
    },
  },
})
