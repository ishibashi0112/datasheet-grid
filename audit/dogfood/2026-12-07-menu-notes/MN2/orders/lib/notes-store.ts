'use client';
// Notes are kept in localStorage, behind a fake async "API" (latency + occasional failure),
// so the UI code looks like it would with a real backend.
import type { GridCellNote, GridCellNoteChange } from '@ishibashi0112/spreadsheet-grid/lite';

const KEY = 'mn2.orderNotes.v1';

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function failRate(): number {
  if (typeof window === 'undefined') return 0;
  const v = new URLSearchParams(window.location.search).get('fail');
  return v === null ? 0.1 : Number(v);
}

export function loadLocalNotes(): GridCellNote[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as GridCellNote[]) : [];
  } catch {
    return [];
  }
}

export async function saveNoteChange(change: GridCellNoteChange): Promise<void> {
  await sleep(200 + Math.random() * 300);
  if (Math.random() < failRate()) throw new Error('Network error (simulated)');
  const notes = loadLocalNotes().filter((n) => !(n.rowKey === change.rowKey && n.columnKey === change.columnKey));
  if (change.note) notes.push({ rowKey: change.rowKey, columnKey: change.columnKey, text: change.note.text });
  window.localStorage.setItem(KEY, JSON.stringify(notes));
}
