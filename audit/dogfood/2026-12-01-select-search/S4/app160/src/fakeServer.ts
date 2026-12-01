import { parts, equipmentById } from './data';

// 交換部品の擬似サーバー(ブラウザの中)。遅延・失敗・空の結果を画面の設定から切り替える
export const serverSettings = {
  delayMs: 500,
  fail: false,
  empty: false,
};

export type PartsCallLog = { query: string; equipmentId: string | null; aborted: boolean; resolved: boolean };
declare global {
  interface Window {
    __partsCalls: PartsCallLog[];
    __serverSettings: typeof serverSettings;
  }
}
window.__partsCalls = [];
window.__serverSettings = serverSettings;

export function searchParts(query: string, equipmentId: string | null, signal: AbortSignal) {
  const log: PartsCallLog = { query, equipmentId, aborted: false, resolved: false };
  window.__partsCalls.push(log);
  return new Promise<{ id: string; name: string; stock: number }[]>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (serverSettings.fail) {
        reject(new Error('擬似サーバーのエラー'));
        return;
      }
      log.resolved = true;
      if (serverSettings.empty) {
        resolve([]);
        return;
      }
      const kind = equipmentId ? equipmentById.get(equipmentId)?.kind : undefined;
      const q = query.trim();
      const items = parts
        .filter((p) => (kind ? p.kinds.includes(kind) : true))
        .filter((p) => (q ? p.name.includes(q) || p.id.includes(q.toUpperCase()) : true))
        .slice(0, 50)
        .map((p) => ({ id: p.id, name: p.name, stock: p.stock }));
      resolve(items);
    }, serverSettings.delayMs);
    signal.addEventListener('abort', () => {
      log.aborted = true;
      window.clearTimeout(timer);
      reject(new DOMException('中断しました', 'AbortError'));
    });
  });
}
