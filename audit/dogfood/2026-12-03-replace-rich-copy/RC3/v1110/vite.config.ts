import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
export default defineConfig({ plugins: [react(), tailwindcss()], base: './', build: { outDir: '../app/dist/v1110', emptyOutDir: true } })
