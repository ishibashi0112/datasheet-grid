import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  server: { port: 5634, strictPort: true },
  preview: { port: 5634, strictPort: true },
  build: {
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), mini: resolve(__dirname, 'mini.html') } },
  },
})
