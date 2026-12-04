import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'path'
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { rollupOptions: { input: { insert: resolve(__dirname, 'min/insert.html') } } },
})
