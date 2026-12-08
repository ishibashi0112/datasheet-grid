import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5786, strictPort: true, host: '127.0.0.1' },
  build: { rollupOptions: { input: { main: 'index.html', min: 'min-shiftf2.html' } } },
  preview: { port: 5786, strictPort: true, host: '127.0.0.1' },
  test: {
    environment: 'jsdom',
    css: false,
  },
} as never)
