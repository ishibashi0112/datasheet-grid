import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vite'
// 公開版 1.5.1 と比べる(ポート 5606 を使い回すので同時には起動しない)
export default defineConfig({ plugins: [solid()], server: { port: 5606, strictPort: true }, preview: { port: 5606, strictPort: true } })
