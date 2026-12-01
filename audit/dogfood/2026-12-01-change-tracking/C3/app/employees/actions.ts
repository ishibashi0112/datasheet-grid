'use server';

import { getEmployee, listEmployees, putEmployee, resetDb } from '@/lib/db';
import type { Employee, EmployeePatch, SaveResult } from '@/lib/types';

export type FailMode = 'random' | 'none' | 'all' | 'odd-rows';
const g = globalThis as unknown as { __failMode?: FailMode; __saveLog?: unknown[] };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function setFailMode(mode: FailMode) {
  g.__failMode = mode;
}

export async function getSaveLog() {
  return g.__saveLog ?? [];
}

export async function resetServer() {
  resetDb();
  g.__saveLog = [];
}

// 直した列だけを送ってもらい、サーバーで検査・正規化して保存する。
export async function saveEmployees(patches: EmployeePatch[]): Promise<SaveResult> {
  const mode = g.__failMode ?? 'random';
  (g.__saveLog ??= []).push({ at: new Date().toISOString(), patches });
  await sleep(600 + Math.random() * 900);
  if (mode === 'all' || (mode === 'random' && Math.random() < 0.2)) {
    return { ok: false, error: 'Database is temporarily unavailable (503).' };
  }
  const saved: string[] = [];
  const failed: { id: string; reason: string }[] = [];
  const all = listEmployees();
  patches.forEach((patch, index) => {
    const current = getEmployee(patch.id);
    if (!current) {
      failed.push({ id: patch.id, reason: 'Employee not found' });
      return;
    }
    // 競合: 送ってきた「変更前」とサーバーの今の値が違う
    for (const [k, v] of Object.entries(patch.original)) {
      if ((current as Record<string, unknown>)[k] !== v) {
        failed.push({ id: patch.id, reason: `Conflict on ${k}: changed by someone else` });
        return;
      }
    }
    if (mode === 'odd-rows' && index % 2 === 1) {
      failed.push({ id: patch.id, reason: 'Row is locked by another user' });
      return;
    }
    if (mode === 'random' && Math.random() < 0.1) {
      failed.push({ id: patch.id, reason: 'Row is locked by another user' });
      return;
    }
    const next: Employee = { ...current, ...patch.changes, updatedAt: new Date().toISOString() };
    // 正規化: 前後の空白・メールは小文字
    next.name = next.name.trim();
    next.nameEn = next.nameEn.trim();
    next.email = next.email.trim().toLowerCase();
    if (!next.email.includes('@')) {
      failed.push({ id: patch.id, reason: 'Invalid email' });
      return;
    }
    if (all.some((e) => e.id !== next.id && e.email === next.email)) {
      failed.push({ id: patch.id, reason: 'Email already used' });
      return;
    }
    putEmployee(next);
    saved.push(patch.id);
  });
  return { ok: true, saved, failed };
}

// ほかの人の更新(人事システムからの同期など)
export async function simulateExternalUpdate(ids: string[], patch: Partial<Employee>) {
  for (const id of ids) {
    const current = getEmployee(id);
    if (current) putEmployee({ ...current, ...patch, updatedAt: new Date().toISOString() });
  }
}
