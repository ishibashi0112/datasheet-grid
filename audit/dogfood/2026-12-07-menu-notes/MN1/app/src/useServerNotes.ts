import { useCallback, useEffect, useState } from 'react';
import { notifications } from '@mantine/notifications';
import type { GridCellNote, GridCellNoteChange } from '@ishibashi0112/spreadsheet-grid';
import { fetchNotes, saveNote } from './fakeServer';
import { appLog } from './appLog';

const sameCell = (a: { rowKey: unknown; columnKey: string }, b: { rowKey: unknown; columnKey: string }) =>
  a.rowKey === b.rowKey && a.columnKey === b.columnKey;

/** 失敗した 1 つの変更だけを戻す。失敗を待つ間に同じセルへ書き直していたら、新しい方を残す。 */
export function revertNoteChange(current: GridCellNote[], change: GridCellNoteChange): GridCellNote[] {
  const now = current.find((note) => sameCell(note, change));
  const expected = change.note?.text ?? null;
  if ((now?.text ?? null) !== expected) return current;
  const rest = current.filter((note) => !sameCell(note, change));
  return change.previous ? [...rest, change.previous] : rest;
}

export function useServerNotes(table: string, label: (change: GridCellNoteChange) => string) {
  const [notes, setNotes] = useState<GridCellNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchNotes(table)
      .then((loaded) => {
        if (!alive) return;
        // 読み込む前に書いたメモがあれば残す
        setNotes((current) => [...loaded.filter((n) => !current.some((c) => sameCell(c, n))), ...current]);
      })
      .catch((error: unknown) => {
        notifications.show({ color: 'red', title: 'メモを読み込めませんでした', message: String(error) });
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [table]);

  const onCellNotesChange = useCallback(
    (next: GridCellNote[], change: GridCellNoteChange) => {
      appLog.push({ kind: `notes:${table}`, next: structuredClone(next), change: structuredClone(change) });
      setNotes(next);
      setPending((n) => n + 1);
      saveNote(table, change)
        .then(() => {
          appLog.push({ kind: `notes-saved:${table}`, change: structuredClone(change) });
        })
        .catch((error: unknown) => {
          appLog.push({ kind: `notes-failed:${table}`, change: structuredClone(change) });
          setNotes((current) => revertNoteChange(current, change));
          notifications.show({
            color: 'red',
            title: 'メモを保存できませんでした',
            message: `${label(change)}: ${error instanceof Error ? error.message : String(error)}。元に戻しました。`,
          });
        })
        .finally(() => setPending((n) => n - 1));
    },
    [table, label],
  );

  return { notes, setNotes, loading, pending, onCellNotesChange };
}
