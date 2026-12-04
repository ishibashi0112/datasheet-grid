// ほかの人が今いるセル(擬似の WebSocket)。setInterval で 1〜2 秒ごとに少しずつ動く。
import { useEffect, useState } from 'react';

export type Presence = { userId: string; name: string; color: string; rowKey: string; columnKey: string };

const USERS = [
  { userId: 'u-sato', name: '佐藤', color: '#2563eb' },
  { userId: 'u-suzuki', name: '鈴木', color: '#059669' },
  { userId: 'u-takahashi', name: '高橋 美咲', color: '#c026d3' },
];

const MOVABLE_COLUMNS = ['dept', 'account', 'q1', 'q2', 'q3', 'q4', 'memo'];

export function usePresence(rowKeys: readonly string[], enabled: boolean, frozen: boolean): { list: Presence[]; place: PresenceSetter } {
  const [list, setList] = useState<Presence[]>(() =>
    USERS.map((user, i) => ({
      ...user,
      rowKey: rowKeys[2 + i * 4] ?? rowKeys[0] ?? '',
      columnKey: MOVABLE_COLUMNS[2 + i] ?? 'q1',
    })),
  );

  useEffect(() => {
    if (!enabled || frozen) return;
    const timers = USERS.map((user, i) => {
      const tick = () => {
        setList((prev) =>
          prev.map((p) => {
            if (p.userId !== user.userId) return p;
            const rowIndex = Math.max(0, rowKeys.indexOf(p.rowKey));
            const nextRow = Math.min(rowKeys.length - 1, Math.max(0, rowIndex + Math.round((Math.random() - 0.5) * 4)));
            const colIndex = Math.max(0, MOVABLE_COLUMNS.indexOf(p.columnKey));
            const nextCol = Math.min(MOVABLE_COLUMNS.length - 1, Math.max(0, colIndex + Math.round((Math.random() - 0.5) * 2)));
            return { ...p, rowKey: rowKeys[nextRow] ?? p.rowKey, columnKey: MOVABLE_COLUMNS[nextCol] ?? p.columnKey };
          }),
        );
      };
      return setInterval(tick, 1000 + i * 400 + Math.random() * 400);
    });
    return () => timers.forEach(clearInterval);
  }, [enabled, frozen, rowKeys]);

  const place: PresenceSetter = (userId, rowKey, columnKey) =>
    setList((prev) => prev.map((p) => (p.userId === userId ? { ...p, rowKey, columnKey } : p)));
  return { list: enabled ? list : [], place };
}

/** テスト用: 人の場所を決める。 */
export type PresenceSetter = (userId: string, rowKey: string, columnKey: string) => void;
