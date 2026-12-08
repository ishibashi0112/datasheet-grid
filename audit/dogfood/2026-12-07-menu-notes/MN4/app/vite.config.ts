import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5784, strictPort: true },
  preview: { port: 5784, strictPort: true },
  build: { rollupOptions: { input: { main: 'index.html', mini: 'mini.html' } } },
})
