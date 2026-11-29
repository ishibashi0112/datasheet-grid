import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// 公開版 1.5.1 との比べ用。G5 の割り当てのポートを使うので、本体のサーバーを止めてから起動する。
export default defineConfig({
  plugins: [react()],
  server: { port: 5605, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5605, strictPort: true, host: '127.0.0.1' },
  build: { rollupOptions: { input: { min: 'min.html' } } },
})
