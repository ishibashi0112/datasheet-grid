// 追加(1.10.0 / Excel のキー): excelShortcuts の指定の読み方(logic/excelShortcuts)のテストです。
import { describe, expect, it } from 'vitest';
import { resolveExcelShortcuts, usesExcelShortcutCommands } from './excelShortcuts';

describe('resolveExcelShortcuts', () => {
  it('省略は切り取りだけ、true は 7 つとも、false は 7 つとも効かない', () => {
    expect(resolveExcelShortcuts(undefined)).toEqual({
      cut: true,
      fillDown: false,
      fillRight: false,
      fillSelection: false,
      today: false,
      selectRow: false,
      selectColumn: false,
    });
    expect(Object.values(resolveExcelShortcuts(true)).every(Boolean)).toBe(true);
    expect(Object.values(resolveExcelShortcuts(false)).some(Boolean)).toBe(false);
  });

  it('オブジェクトは書かなかったキーが効き、false を書いたキーだけ外す', () => {
    expect(resolveExcelShortcuts({ fillDown: false, cut: false })).toEqual({
      cut: false,
      fillDown: false,
      fillRight: true,
      fillSelection: true,
      today: true,
      selectRow: true,
      selectColumn: true,
    });
    expect(resolveExcelShortcuts({})).toEqual(resolveExcelShortcuts(true));
  });

  it('usesExcelShortcutCommands は切り取り以外のどれかが効くとき', () => {
    expect(usesExcelShortcutCommands(resolveExcelShortcuts(undefined))).toBe(false);
    expect(usesExcelShortcutCommands(resolveExcelShortcuts({ fillDown: false, fillRight: false, fillSelection: false, today: false, selectRow: false, selectColumn: false }))).toBe(false);
    expect(usesExcelShortcutCommands(resolveExcelShortcuts({ fillDown: false, fillRight: false, fillSelection: false, today: false, selectRow: false }))).toBe(true);
  });
});