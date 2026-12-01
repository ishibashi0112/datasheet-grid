import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ plugins: [react()], base: './', define: process.env.DEVBUILD ? { 'process.env.NODE_ENV': '"development"' } : {}, build: { minify: !process.env.DEVBUILD } })
