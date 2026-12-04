import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        original: resolve(__dirname, 'min/original.html'),
        insert: resolve(__dirname, 'min/insert.html'),
      },
    },
  },
})
