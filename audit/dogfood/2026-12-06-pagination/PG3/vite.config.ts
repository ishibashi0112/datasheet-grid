import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5683, strictPort: true },
  preview: { port: 5683, strictPort: true },
  build: {
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), plain: resolve(import.meta.dirname, 'plain.html'), min: resolve(import.meta.dirname, 'min.html') },
    },
  },
})
