// 追加(本体分解 E-2): debounce ストアの単体テストです(静止後に一度だけ反映 / 連続更新の合体 / enabled=false では
//   反映しない / dispose でタイマー停止)。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createDebouncedValueStore } from './debouncedValueStore';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('createDebouncedValueStore', () => {
  it('live 値の変化は delay 静止後に一度だけ snapshot へ反映され、購読者へ通知される', () => {
    const store = createDebouncedValueStore('a', 300);
    const listener = vi.fn();
    store.subscribe(listener);
    store.update({ value: 'b', enabled: true });
    store.update({ value: 'c', enabled: true });
    vi.advanceTimersByTime(299);
    expect(store.getSnapshot()).toBe('a');
    vi.advanceTimersByTime(1);
    expect(store.getSnapshot()).toBe('c');
    expect(listener).toHaveBeenCalledTimes(1);
    // 同じ値の update はタイマーを張り直さない。
    store.update({ value: 'c', enabled: true });
    vi.advanceTimersByTime(300);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('enabled=false では反映せず、dispose で保留中のタイマーを止める', () => {
    const store = createDebouncedValueStore(0, 100);
    store.update({ value: 1, enabled: false });
    vi.advanceTimersByTime(100);
    expect(store.getSnapshot()).toBe(0);
    store.update({ value: 2, enabled: true });
    store.dispose();
    vi.advanceTimersByTime(100);
    expect(store.getSnapshot()).toBe(0);
  });

  it('isPending は反映を待つ間だけ true(今と同じ値を待つ間は false。1.14.0)', () => {
    const store = createDebouncedValueStore({ key: 'a' }, 300, (a, b) => a.key === b.key);
    expect(store.isPending()).toBe(false);
    // 付けた直後の 1 回目(今と同じ条件)は待っていない。
    store.update({ value: { key: 'a' }, enabled: true });
    expect(store.isPending()).toBe(false);
    store.update({ value: { key: 'b' }, enabled: true });
    expect(store.isPending()).toBe(true);
    vi.advanceTimersByTime(300);
    expect(store.isPending()).toBe(false);
    expect(store.getSnapshot()).toEqual({ key: 'b' });
  });
});