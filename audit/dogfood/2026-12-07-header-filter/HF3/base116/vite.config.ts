import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/base/',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../serve/base' },
})
