// ブラウザの中の擬似サーバー。遅延と失敗(既定 10%)を入れる。
const params = new URLSearchParams(location.search);
const FAIL_RATE = Number(params.get('fail') ?? '0.1');
const MIN_DELAY = Number(params.get('delay') ?? '250');

export class ServerError extends Error {}

const call = <R>(label: string, result: () => R): Promise<R> =>
  new Promise((resolve, reject) => {
    const delay = MIN_DELAY + Math.random() * MIN_DELAY * 2;
    setTimeout(() => {
      if (Math.random() < FAIL_RATE) {
        reject(new ServerError(`${label} に失敗しました(サーバーエラー 503)`));
        return;
      }
      resolve(result());
    }, delay);
  });

export const fileApi = {
  move: (id: string, newParentId: string | null) => call('移動', () => ({ id, newParentId })),
  remove: (ids: string[]) => call('削除', () => ({ removed: ids.length })),
  rename: (id: string, name: string) => call('名前の変更', () => ({ id, name })),
  update: (id: string, patch: Record<string, unknown>) => call('更新', () => ({ id, patch })),
};
