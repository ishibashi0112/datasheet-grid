/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: { main: 'index.html', min: 'min.html' } } },
  test: {
    include: ['src/**/*.test.tsx'],
  },
})
