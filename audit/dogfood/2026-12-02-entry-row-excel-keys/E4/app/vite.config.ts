import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  server: { port: 5644, strictPort: true },
  preview: { port: 5644, strictPort: true },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        lasttab: resolve(__dirname, 'min/lasttab.html'),
        savewait: resolve(__dirname, 'min/savewait.html'),
      },
    },
  },
})
