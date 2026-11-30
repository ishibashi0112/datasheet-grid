// SelectCellEditor(select エディタ)の単体テストです。CellEditorLayer の種別ディスパッチ経由で
//   描画し、body 直下ポータルの候補リスト・キーボード操作・確定 / キャンセルを検証します。
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';

import { CellEditorLayer } from '../CellEditorLayer';
import type { GridSelectEditorOption } from '../model/gridTypes';

afterEach(() => {
  cleanup();
});

type Row = { fruit: string };

const rect = { left: 0, top: 0, width: 120, height: 32 };

const options: GridSelectEditorOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'berry', label: 'Berry' },
];

const renderSelectEditor = ({
  editorOptions = options,
  value = 'banana',
  themeClassName,
  initialValue,
}: {
  editorOptions?:
    | GridSelectEditorOption[]
    | ((row: Row) => GridSelectEditorOption[]);
  value?: unknown;
  themeClassName?: string;
  // 印字キーでの開始を模すときに指定(未指定 = F2 等でセル値の文字列が初期値)。
  initialValue?: string;
} = {}) => {
  const onCommit = vi.fn();
  const onCancel = vi.fn();
  const { container } = render(
    <CellEditorLayer<Row>
      rect={rect}
      headerHeight={40}
      leadingWidth={56}
      initialValue={initialValue ?? String(value ?? '')}
      editor={{ type: 'select', options: editorOptions }}
      editorSession={{
        row: { fruit: 'banana' },
        rowIndex: 0,
        sourceRowIndex: 0,
        rowKey: 0,
        colIndex: 0,
        column: { key: 'fruit', width: 120 },
        value,
      }}
      themeClassName={themeClassName}
      onCommit={onCommit}
      onCancel={onCancel}
    />,
  );
  const input = container.querySelector<HTMLInputElement>(
    '.ssg-cell-editor-input',
  );
  if (!input) {
    throw new Error('ssg-cell-editor-input が見つかりません');
  }
  const popover = document.querySelector<HTMLDivElement>(
    '.ssg-select-editor-popover',
  );
  if (!popover) {
    throw new Error('ssg-select-editor-popover が見つかりません');
  }
  return { onCommit, onCancel, input, popover };
};

describe('SelectCellEditor', () => {
  it('body 直下ポータルに候補リストが描画され、現在値がハイライトされる', () => {
    const { input, popover } = renderSelectEditor({
      themeClassName: 'ssg-theme-dark',
    });
    expect(popover.parentElement).toBe(document.body);
    expect(popover.classList.contains('ssg-theme-dark')).toBe(true);

    const optionElements = popover.querySelectorAll('[role="option"]');
    expect(optionElements).toHaveLength(3);
    expect(optionElements[1].getAttribute('aria-selected')).toBe('true');
    // インセル input はハイライト中の label を表示します(1.0.2 から readOnly ではなく、ソフトキーボードは inputMode="none" で出さない)。
    expect(input.getAttribute('inputmode')).toBe('none');
    expect(input.value).toBe('Banana');
  });

  it('ArrowDown + Enter でハイライト候補の value を down 方向 commit する', () => {
    const { onCommit, input } = renderSelectEditor();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('berry', 'down', expect.objectContaining({ value: 'berry' }));
  });

  // 追加(dogfood DF-13): Home / End / PageUp / PageDown は候補の移動にして、ブラウザの既定の動作(グリッドのスクロール)を止める。
  it('Home / End は先頭 / 末尾の候補、PageUp / PageDown は端で止まり、どれも既定の動作を止める', () => {
    const { onCommit, input } = renderSelectEditor();
    // fireEvent は既定の動作が止められると false を返します。
    const press = (key: string) => !fireEvent.keyDown(input, { key });
    expect(press('End')).toBe(true);
    expect(input.value).toBe('Berry');
    expect(press('Home')).toBe(true);
    expect(input.value).toBe('Apple');
    expect(press('PageDown')).toBe(true);
    expect(input.value).toBe('Berry');
    expect(press('PageUp')).toBe(true);
    expect(input.value).toBe('Apple');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('Escape / blur は cancel する(select にドラフト概念はない)', () => {
    const { onCommit, onCancel, input } = renderSelectEditor();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.blur(input);
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('候補クリックで方向なし commit する', () => {
    const { onCommit, popover } = renderSelectEditor();
    const optionElements = popover.querySelectorAll('[role="option"]');
    fireEvent.click(optionElements[0]);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('apple', undefined, expect.objectContaining({ value: 'apple' }));
  });

  it('IME 変換中(isComposing)の Enter は commit しない', () => {
    const { onCommit, input } = renderSelectEditor();
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('タイプアヘッド(label 前方一致)でハイライトがジャンプする', () => {
    const { onCommit, input } = renderSelectEditor({ value: 'apple' });
    fireEvent.keyDown(input, { key: 'b' });
    fireEvent.keyDown(input, { key: 'e' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith('berry', 'down', expect.objectContaining({ value: 'berry' }));
  });

  // 追加(audit RD-9): 印字キーで開始したら、そのキーをタイプアヘッドに使う(続けて打つと前方一致を伸ばせる)。
  it('印字キーで開始したら、そのキーで始まる候補をハイライトして始める', () => {
    const { onCommit, input } = renderSelectEditor({ value: 'banana', initialValue: 'a' });
    expect(input.value).toBe('Apple');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith('apple', 'down', expect.objectContaining({ value: 'apple' }));
  });

  it('開始キーに続けて打つと前方一致を伸ばし、一致しない開始キーは現在値のまま', () => {
    const first = renderSelectEditor({ value: 'apple', initialValue: 'b' });
    expect(first.input.value).toBe('Banana');
    fireEvent.keyDown(first.input, { key: 'e' });
    expect(first.input.value).toBe('Berry');
    cleanup();
    const second = renderSelectEditor({ value: 'banana', initialValue: 'z' });
    expect(second.input.value).toBe('Banana');
  });

  it('動的 options(行依存関数)は編集中の行で解決される', () => {
    const { popover } = renderSelectEditor({
      editorOptions: (row) => [
        { value: row.fruit, label: `動的:${row.fruit}` },
      ],
    });
    const optionElements = popover.querySelectorAll('[role="option"]');
    expect(optionElements).toHaveLength(1);
    expect(optionElements[0].textContent).toBe('動的:banana');
  });

  it('候補 0 件のとき Enter は cancel し、空表示を出す', () => {
    const { onCommit, onCancel, input, popover } = renderSelectEditor({
      editorOptions: [],
    });
    expect(popover.querySelector('.ssg-select-editor-empty')).not.toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 E-08): IME で確定した文字で候補へ移る。
  it('IME で確定した文字で始まる(無ければ含む)候補へ移り、変換中は入力欄に変換の文字を出す', () => {
    const { input, popover } = renderSelectEditor({
      editorOptions: [
        { value: 'a', label: '東京電機' },
        { value: 'b', label: '大阪製作所' },
        { value: 'c', label: '名古屋工業' },
      ],
      value: 'a',
    });
    expect(input.readOnly).toBe(false);
    expect(input.getAttribute('inputmode')).toBe('none');
    fireEvent.compositionStart(input, { data: '' });
    fireEvent.change(input, { target: { value: 'なご' }, nativeEvent: { isComposing: true } });
    fireEvent.compositionEnd(input, { data: '名古' });
    expect(input.value).toBe('名古屋工業');
    expect(popover.querySelector('.ssg-select-editor-option--highlighted')?.textContent).toBe('名古屋工業');
    fireEvent.compositionStart(input, { data: '' });
    fireEvent.compositionEnd(input, { data: '製作' });
    expect(input.value).toBe('大阪製作所');
  });

  it('変換でない入力(Backspace など)では名前を変えない', () => {
    const { input } = renderSelectEditor();
    const before = input.value;
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe(before);
  });
});