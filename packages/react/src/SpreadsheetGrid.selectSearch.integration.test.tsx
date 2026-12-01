// 追加(1.7.0 / 検索できる選択エディタ): select エディタの search / allowFreeText / loadOptions / fillRow の結合テストです。
//   打って絞る・並び・太字・キー・確定 / 取り消し・自由入力・サーバーから候補を取る・ほかの項目も書く(1 回の編集と
//   1 回の元に戻す)・読み上げ(combobox の list autocomplete)。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type {
  GridColumn,
  GridSelectEditorOption,
  GridSelectLoadOptionsParams,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from './model/gridTypes';

type Row = { id: number; customer: string; code: string; name: string; price: number };

const CUSTOMERS: GridSelectEditorOption[] = [
  { value: 'C-001', label: '東京商事', description: 'C-001', searchText: 'とうきょうしょうじ' },
  { value: 'C-002', label: '大阪商事', description: 'C-002', searchText: 'おおさかしょうじ' },
  { value: 'C-003', label: '商事センター', description: 'C-003' },
  { value: 'C-004', label: 'ボルト工業', description: 'C-004' },
];

type Product = { code: string; name: string; price: number };
const PRODUCTS: Product[] = [
  { code: 'P-100', name: 'ボルト M6', price: 12 },
  { code: 'P-200', name: 'ナット M6', price: 8 },
];
const PRODUCT_OPTIONS: GridSelectEditorOption[] = PRODUCTS.map((product) => ({
  value: product.code,
  label: product.code,
  description: product.name,
  data: product,
}));

const makeColumns = (
  customerEditor: Partial<Extract<NonNullable<GridColumn<Row>['editor']>, { type: 'select' }>> = {},
): GridColumn<Row>[] => [
  {
    key: 'customer',
    title: '得意先',
    width: 160,
    editable: true,
    editor: { type: 'select', options: CUSTOMERS, search: true, ...customerEditor },
    valueFormatter: ({ value }) => CUSTOMERS.find((option) => option.value === value)?.label ?? String(value ?? ''),
  },
  {
    key: 'code',
    title: '品番',
    width: 120,
    editable: true,
    editor: {
      type: 'select',
      options: PRODUCT_OPTIONS,
      search: true,
      fillRow: (option) => {
        const product = option.data as Product;
        return { name: product.name, price: product.price };
      },
    },
  },
  { key: 'name', title: '品名', width: 160, editable: true },
  { key: 'price', title: '単価', width: 100, editable: true, editor: { type: 'number' } },
];

const INITIAL: Row[] = [
  { id: 1, customer: 'C-002', code: '', name: '', price: 0 },
  { id: 2, customer: 'C-001', code: '', name: '', price: 0 },
];

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
});

let currentRows: Row[] = [];
const rowsChange = vi.fn();

function Harness({
  gridRef,
  columns,
  extra,
}: {
  gridRef: Ref<SpreadsheetGridHandle<Row>>;
  columns: GridColumn<Row>[];
  extra?: Partial<SpreadsheetGridProps<Row>>;
}) {
  const [rows, setRows] = useState<Row[]>(INITIAL);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      rows={rows}
      onRowsChange={(next) => {
        rowsChange(next);
        setRows(next);
      }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      {...extra}
    />
  );
}

const setup = (columns: GridColumn<Row>[] = makeColumns(), extra?: Partial<SpreadsheetGridProps<Row>>) => {
  rowsChange.mockClear();
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const view = render(<Harness gridRef={ref} columns={columns} extra={extra} />);
  const shell = view.container.querySelector<HTMLElement>('.ssg-shell')!;
  const open = (row: number, col: number, keyInit: { key: string } = { key: 'F2' }) => {
    act(() => {
      ref.current?.setActiveCell({ row, col });
    });
    fireEvent.keyDown(shell, keyInit);
    return document.activeElement as HTMLInputElement;
  };
  return { ...view, ref, shell, open };
};

const optionTexts = () =>
  Array.from(document.querySelectorAll('.ssg-select-editor-popover [role="option"] .ssg-select-editor-option-label')).map(
    (option) => option.textContent,
  );
const highlightedText = (input: HTMLInputElement) =>
  document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.querySelector('.ssg-select-editor-option-label')
    ?.textContent;
const type = (input: HTMLInputElement, text: string) => {
  fireEvent.change(input, { target: { value: text } });
};

describe('開く', () => {
  it('F2 で開くと今の値の名前を全部選んだ入力欄、一覧は全件で今の値をハイライト', () => {
    const { open } = setup();
    const input = open(0, 0);
    expect(input.tagName).toBe('INPUT');
    expect(input.classList.contains('ssg-cell-editor-input--search')).toBe(true);
    expect(input.value).toBe('大阪商事');
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('大阪商事'.length);
    expect(optionTexts()).toEqual(['東京商事', '大阪商事', '商事センター', 'ボルト工業']);
    expect(highlightedText(input)).toBe('大阪商事');
  });

  it('読み上げは combobox(list autocomplete)で、一覧は listbox、候補は option(全体の数と位置)', () => {
    const { open } = setup();
    const input = open(0, 0);
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(input.getAttribute('aria-label')).toBe('得意先 を編集');
    const listbox = document.getElementById(input.getAttribute('aria-controls') ?? '');
    expect(listbox?.getAttribute('role')).toBe('listbox');
    const active = document.getElementById(input.getAttribute('aria-activedescendant') ?? '');
    expect(active?.getAttribute('role')).toBe('option');
    expect(active?.getAttribute('aria-selected')).toBe('true');
    expect(active?.getAttribute('aria-setsize')).toBe('4');
    expect(active?.getAttribute('aria-posinset')).toBe('2');
  });

  it('印字キーで開くとその文字で絞った状態から(カーソルは後ろ)', () => {
    const { open } = setup();
    const input = open(0, 0, { key: '商' });
    expect(input.value).toBe('商');
    expect(input.selectionStart).toBe(1);
    expect(optionTexts()).toEqual(['商事センター', '東京商事', '大阪商事']);
    expect(highlightedText(input)).toBe('商事センター');
  });
});

describe('打って絞る', () => {
  it('先頭が一致する候補が上・途中が一致する候補が下、一致した所は太字', () => {
    const { open } = setup();
    const input = open(0, 0);
    type(input, '商事');
    expect(optionTexts()).toEqual(['商事センター', '東京商事', '大阪商事']);
    const marks = Array.from(document.querySelectorAll('.ssg-select-editor-popover mark.ssg-select-editor-match')).map(
      (mark) => mark.textContent,
    );
    expect(marks).toEqual(['商事', '商事', '商事']);
    expect(highlightedText(input)).toBe('商事センター');
  });

  it('ひらがな・カタカナ・全角半角を区別せず、searchText と description でも当たる', () => {
    const { open } = setup();
    const input = open(0, 0);
    type(input, 'ﾎﾞﾙﾄ');
    expect(optionTexts()).toEqual(['ボルト工業']);
    type(input, 'おおさか');
    expect(optionTexts()).toEqual(['大阪商事']);
    type(input, 'c-003');
    expect(optionTexts()).toEqual(['商事センター']);
  });

  it('Enter でハイライトの候補を確定して下へ', () => {
    const { open } = setup();
    const input = open(0, 0);
    type(input, 'ボルト');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.customer).toBe('C-004');
    expect(rowsChange).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.ssg-select-editor-popover')).toBeNull();
  });

  it('↓ でハイライトを動かして Tab で確定', () => {
    const { open } = setup();
    const input = open(0, 0);
    type(input, '商事');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(highlightedText(input)).toBe('東京商事');
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(currentRows[0]?.customer).toBe('C-001');
  });

  it('一致しないときは知らせを出し、Enter は何もしない(開いたまま)。Escape で取り消し', () => {
    const { open } = setup();
    const input = open(0, 0);
    type(input, '名古屋');
    expect(optionTexts()).toEqual([]);
    expect(document.querySelector('.ssg-select-editor-popover [role="status"]')?.textContent).toBe('一致する候補がありません');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(rowsChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(document.querySelector('.ssg-select-editor-popover')).toBeNull();
    expect(currentRows[0]?.customer).toBe('C-002');
  });

  it('候補を押すと確定(押してもフォーカスは入力欄のまま = 先に blur で取り消さない)', () => {
    const { open } = setup();
    const input = open(0, 0);
    const option = Array.from(document.querySelectorAll<HTMLElement>('.ssg-select-editor-popover [role="option"]'))[2]!;
    const down = fireEvent.pointerDown(option);
    expect(down).toBe(false);
    expect(document.activeElement).toBe(input);
    fireEvent.click(option);
    expect(currentRows[0]?.customer).toBe('C-003');
  });

  // 追加(1.7.0 / 実アプリの点検 S5-01): 一覧が止まったマウスの下に開いても、ポインタが動くまではハイライトを動かさない。
  it('動きの無い pointermove ではハイライトを動かさず、動いたら乗せた候補をハイライト', () => {
    const { open } = setup();
    const input = open(0, 0);
    expect(highlightedText(input)).toBe('大阪商事');
    const option = Array.from(document.querySelectorAll<HTMLElement>('.ssg-select-editor-popover [role="option"]'))[3]!;
    fireEvent.pointerMove(option, { clientX: 50, clientY: 90, movementX: 0, movementY: 0 });
    expect(highlightedText(input)).toBe('大阪商事');
    fireEvent.pointerMove(option, { clientX: 52, clientY: 90, movementX: 2, movementY: 0 });
    expect(highlightedText(input)).toBe('ボルト工業');
  });

  it('候補だけの列はフォーカスが外れたら取り消し', () => {
    const { open } = setup();
    const input = open(0, 0);
    type(input, 'ボルト');
    fireEvent.blur(input);
    expect(rowsChange).not.toHaveBeenCalled();
  });
});

describe('allowFreeText', () => {
  it('打つとハイライトは無し、Enter は打った文字を書く。↓ で候補へ入る', () => {
    const { open } = setup(makeColumns({ allowFreeText: true }));
    let input = open(0, 0);
    type(input, '名古屋商事');
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.customer).toBe('名古屋商事');
    input = open(1, 0);
    type(input, '商事');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(highlightedText(input)).toBe('商事センター');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[1]?.customer).toBe('C-003');
  });

  // 追加(1.7.0 / 実アプリの点検 S3-07・S6-02): 合う候補が無い文字では一覧を出さない。文字を全部消した Enter は空を書く。
  it('合う候補が無い文字では一覧を出さず、文字を全部消した Enter は空を書く', () => {
    const { open } = setup(makeColumns({ allowFreeText: true }));
    let input = open(0, 0);
    type(input, '名古屋');
    expect(document.querySelector('.ssg-select-editor-popover')).toBeNull();
    type(input, '商事');
    expect(optionTexts()).toEqual(['商事センター', '東京商事', '大阪商事']);
    fireEvent.keyDown(input, { key: 'Escape' });
    input = open(0, 0);
    expect(highlightedText(input)).toBe('大阪商事');
    type(input, '');
    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.customer).toBe('');
  });

  it('フォーカスが外れたら打った文字を書く(打っていなければ書かない)', () => {
    const { open } = setup(makeColumns({ allowFreeText: true }));
    let input = open(0, 0);
    fireEvent.blur(input);
    expect(rowsChange).not.toHaveBeenCalled();
    input = open(0, 0);
    type(input, '新しい会社');
    fireEvent.blur(input);
    expect(currentRows[0]?.customer).toBe('新しい会社');
  });

  // 追加(レビュー): フォーカスが外れたときの確定が reject の検査で拒まれたら取り消し(エディタを開いたまま残さない)。
  it('フォーカスが外れたときに検査で拒まれたら取り消して閉じる', () => {
    const columns = makeColumns({ allowFreeText: true }).map((column) =>
      column.key === 'customer'
        ? { ...column, validationMode: 'reject' as const, validate: ({ value }: { value: unknown }) => String(value).length <= 5 || '5 文字まで' }
        : column,
    );
    const { open } = setup(columns);
    const input = open(0, 0);
    type(input, 'とても長い会社の名前');
    fireEvent.blur(input);
    expect(document.querySelector('.ssg-cell-editor-input--search')).toBeNull();
    expect(rowsChange).not.toHaveBeenCalled();
    expect(currentRows[0]?.customer).toBe('C-002');
  });
});

// 追加(レビュー): options を関数で書くと描くたびに新しい配列になる。親の描き直しで ↓ で選んだハイライトを 1 件目へ戻さない。
describe('描き直し', () => {
  it('関数の options が新しい配列を返しても、親の描き直しでハイライトを保つ', () => {
    let bump = () => {};
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const columns = makeColumns({ options: () => CUSTOMERS.slice() });
    function Parent() {
      const [count, setCount] = useState(0);
      useEffect(() => {
        bump = () => setCount((value) => value + 1);
      }, []);
      return (
        <div data-count={count}>
          <Harness gridRef={ref} columns={columns} />
        </div>
      );
    }
    const view = render(<Parent />);
    const shell = view.container.querySelector<HTMLElement>('.ssg-shell')!;
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 0 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    const input = document.activeElement as HTMLInputElement;
    expect(highlightedText(input)).toBe('大阪商事');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(highlightedText(input)).toBe('商事センター');
    act(() => bump());
    expect(highlightedText(input)).toBe('商事センター');
  });
});

describe('fillRow(ほかの項目も書く)', () => {
  it('品番を選ぶと品名と単価も 1 回の編集で書き、元に戻すも 1 回', () => {
    const { open, ref } = setup();
    const input = open(0, 1);
    type(input, 'ナット');
    expect(optionTexts()).toEqual(['P-200']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(rowsChange).toHaveBeenCalledTimes(1);
    expect(currentRows[0]).toEqual({ id: 1, customer: 'C-002', code: 'P-200', name: 'ナット M6', price: 8 });
    act(() => {
      ref.current?.undo();
    });
    expect(currentRows[0]).toEqual(INITIAL[0]);
  });
});

describe('loadOptions(サーバーから候補を取る)', () => {
  const wait = (ms: number) =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });

  it('開いたときに空の文字で呼び、打つと待ってから呼ぶ(前の要求は中断)。読み込み中の知らせ', async () => {
    const calls: GridSelectLoadOptionsParams<Row>[] = [];
    let release: (() => void) | null = null;
    const loadOptions = vi.fn((params: GridSelectLoadOptionsParams<Row>) => {
      calls.push(params);
      const result = CUSTOMERS.filter((option) => option.label.includes(params.query));
      if (params.query === '') {
        return new Promise<GridSelectEditorOption[]>((resolve) => {
          release = () => resolve(result);
        });
      }
      return Promise.resolve(result);
    });
    const { open } = setup(makeColumns({ options: [], loadOptions }));
    const input = open(0, 0);
    // 今の値の名前は列の valueFormatter の文字(候補をまだ取っていないため)。
    expect(input.value).toBe('大阪商事');
    expect(document.querySelector('.ssg-select-editor-popover [role="status"]')?.textContent).toBe('候補を取得中…');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ query: '', rowKey: 1, row: INITIAL[0] });
    expect(calls[0]?.column.key).toBe('customer');
    await act(async () => {
      release?.();
    });
    expect(optionTexts()).toEqual(['東京商事', '大阪商事', '商事センター', 'ボルト工業']);
    type(input, '大阪');
    expect(calls).toHaveLength(1);
    await wait(250);
    expect(calls.map((call) => call.query)).toEqual(['', '大阪']);
    expect(optionTexts()).toEqual(['大阪商事']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.customer).toBe('C-002');
  });

  it('失敗したら知らせと「再試行」', async () => {
    let fail = true;
    const loadOptions = vi.fn(() => (fail ? Promise.reject(new Error('timeout')) : Promise.resolve(CUSTOMERS)));
    const { open } = setup(makeColumns({ options: [], loadOptions }));
    open(0, 0);
    await act(async () => {});
    const error = document.querySelector('.ssg-select-editor-popover [role="alert"]');
    expect(error?.textContent).toContain('候補の取得に失敗しました');
    fail = false;
    const retry = error?.querySelector<HTMLButtonElement>('button');
    expect(retry?.textContent).toBe('再試行');
    await act(async () => {
      retry?.click();
    });
    expect(optionTexts()).toHaveLength(4);
  });

  // 追加(1.7.0 / 実アプリの点検 S2-01・S3-01): 取得中の Enter で確定を待つ間に打った文字は、確定して動いた先のセルの打ち始めに。
  it('取得中の Enter の後に続けて打った文字は、下のセルの打ち始めになる', async () => {
    const answers: ((options: GridSelectEditorOption[]) => void)[] = [];
    const loadOptions = vi.fn((params: GridSelectLoadOptionsParams<Row>) =>
      params.query === ''
        ? Promise.resolve(CUSTOMERS)
        : new Promise<GridSelectEditorOption[]>((resolve) => {
            answers.push(resolve);
          }),
    );
    const { open } = setup(makeColumns({ options: [], loadOptions }));
    const input = open(0, 0);
    await act(async () => {});
    type(input, 'ボルト');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(loadOptions).toHaveBeenLastCalledWith(expect.objectContaining({ query: 'ボルト' }));
    fireEvent.keyDown(input, { key: '大' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.customer).toBe('C-002');
    await act(async () => {
      answers.shift()?.([CUSTOMERS[3]!]);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(currentRows[0]?.customer).toBe('C-004');
    const next = document.querySelector<HTMLInputElement>('.ssg-cell-editor-input--search');
    expect(next?.value).toBe('大');
  });

  it('閉じたら要求を中断する(signal)', async () => {
    const signals: AbortSignal[] = [];
    const loadOptions = vi.fn((params: GridSelectLoadOptionsParams<Row>) => {
      signals.push(params.signal);
      return new Promise<GridSelectEditorOption[]>(() => {});
    });
    const { open } = setup(makeColumns({ options: [], loadOptions }));
    const input = open(0, 0);
    fireEvent.keyDown(input, { key: 'Escape' });
    await act(async () => {});
    expect(signals.at(-1)?.aborted).toBe(true);
  });
});