import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5673, strictPort: true },
  preview: { port: 5673, strictPort: true },
  build: { rollupOptions: { input: { main: 'index.html', min: 'min.html' } } },
})
