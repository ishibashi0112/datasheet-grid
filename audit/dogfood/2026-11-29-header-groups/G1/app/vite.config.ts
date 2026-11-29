import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // 最小再現のページも一緒にビルドする(本番で確かめるため)
      input: { main: resolve(__dirname, 'index.html'), min1: resolve(__dirname, 'min1.html'), min2: resolve(__dirname, 'min2.html') },
    },
  },
})
