/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5656, strictPort: true },
  preview: { port: 5656, strictPort: true },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx'],
    css: true,
  },
})
