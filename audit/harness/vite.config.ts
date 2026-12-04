// 監査ハーネス用の Vite 設定です(ゲート対象外。ライブラリのソースを直接 import して Chromium で動かします)。
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const REPO = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@ishibashi0112\/spreadsheet-grid$/, replacement: `${REPO}/packages/react/src/index.ts` },
      { find: /^@ishibashi0112\/spreadsheet-grid\/style\.css(\?inline)?$/, replacement: `${REPO}/packages/react/src/styles.css$1` },
      // 追加(英語対応): 英語の文言の入口(?lang=en)。
      { find: /^@ishibashi0112\/spreadsheet-grid\/locales\/en$/, replacement: `${REPO}/packages/react/src/locales/en.ts` },
      // 追加(1.14.0): AI エージェントの道具の入口(t-agent-tools)。
      { find: /^@ishibashi0112\/spreadsheet-grid\/ai$/, replacement: `${REPO}/packages/react/src/ai.ts` },
    ],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5177,
    strictPort: true,
    host: '127.0.0.1',
    fs: { allow: [REPO] },
  },
  logLevel: 'warn',
});