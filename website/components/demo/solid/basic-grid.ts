// Solid 版で動くデモ(Solid のクイックスタート)。このサイトは Next.js(React)なので、Solid の JSX は使わず
// createComponent で書き、React の部品(../solid-basic-grid-demo.tsx)が用意した要素へ @solidjs/web の render で描く。
// 表は React 版のデモ(basic-grid-demo.tsx)と同じ。CSS は同じファイルなので、サイトが読み込んだ style.css が効く。
import { createComponent, createSignal } from 'solid-js';
import { render } from '@solidjs/web';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid-solid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid-solid/locales/en';
import type { Lang } from '@/lib/i18n';
import { tr } from '@/lib/demo-text';

type Row = { id: number; name: string; qty: number; price: number };

const buildColumns = (lang: Lang): GridColumn<Row>[] => [
  { key: 'name', title: tr(lang, '商品名'), width: 200, editable: true, filterType: 'text' },
  {
    key: 'qty',
    title: tr(lang, '数量'),
    width: 120,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, step: 1 },
    filterType: 'number',
  },
  {
    key: 'price',
    title: tr(lang, '単価'),
    width: 140,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    filterType: 'number',
  },
];

const buildRows = (lang: Lang): Row[] => [
  { id: 1, name: tr(lang, 'りんご'), qty: 3, price: 120 },
  { id: 2, name: tr(lang, 'バナナ'), qty: 5, price: 80 },
  { id: 3, name: tr(lang, 'みかん'), qty: 8, price: 60 },
  { id: 4, name: tr(lang, 'ぶどう'), qty: 2, price: 480 },
];

function BasicGrid(props: { lang: Lang }) {
  const [rows, setRows] = createSignal<Row[]>(buildRows(props.lang));
  // JSX の <SpreadsheetGrid rows={rows()} … /> と同じ(props の rows は getter にして signal に追従させる)
  return createComponent(SpreadsheetGrid<Row>, {
    get rows() {
      return rows();
    },
    columns: buildColumns(props.lang),
    ...(props.lang === 'en' ? { localeText: localeTextEn } : {}),
    onRowsChange: (next: Row[]) => setRows(next),
    rowKeyGetter: (row: Row) => row.id,
    height: 280,
    theme: 'class',
  });
}

// 描いて、外すための関数を返す
export function mountSolidBasicGrid(element: HTMLElement, lang: Lang): () => void {
  return render(() => createComponent(BasicGrid, { lang }), element);
}