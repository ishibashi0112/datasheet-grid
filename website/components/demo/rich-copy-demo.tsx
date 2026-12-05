'use client';

// 書式つきのコピーのデモ: copyFormat="rich" / copyHeaders。範囲を選んで Ctrl/Cmd+C → 下の「貼り付けて試す」の枠に
//   Ctrl/Cmd+V で、Excel やメールに貼ったときに近い形(罫線・寄せ・チップとカラースケールの色)を見られる。売上の 4 列は
//   列のグループ(見出しの段もコピーに入る)。表をダークにしてもライトの色で書く。
import { useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Store = { id: number; store: string; code: string; apr: number; may: number; jun: number; yoy: number; status: string; opened: string };

const SEED: [string, string, number, number, number, number, string][] = [
  ['梅田店', '00101', 4120, 4380, 4610, 12.4, '2016-04-01'],
  ['難波店', '00102', 3890, 3720, 3810, -3.1, '2014-10-15'],
  ['三宮店', '00103', 2410, 2550, 2790, 8.6, '2019-03-20'],
  ['京都駅前店', '00104', 3120, 3060, 2980, -6.8, '2012-07-01'],
  ['新宿店', '00201', 5230, 5410, 5590, 15.2, '2010-11-11'],
  ['池袋店', '00202', 4470, 4390, 4520, 1.2, '2013-05-08'],
  ['横浜店', '00203', 3980, 3810, 3640, -11.5, '2015-09-01'],
  ['名古屋栄店', '00301', 3650, 3720, 3790, 2.6, '2011-04-22'],
  ['静岡店', '00302', 1820, 1760, 1690, -17.9, '2018-06-30'],
  ['博多店', '00401', 3340, 3510, 3720, 10.8, '2017-12-01'],
];
const statusOf = (yoy: number) => (yoy >= 8 ? '好調' : yoy >= -2 ? '横ばい' : yoy >= -10 ? '要注意' : '不振');
const initialStores: Store[] = SEED.map(([store, code, apr, may, jun, yoy, opened], i) => ({
  id: i + 1,
  store,
  code,
  apr,
  may,
  jun,
  yoy,
  status: statusOf(yoy),
  opened,
}));

const yen = numberFormatter();
const columns: GridColumn<Store>[] = [
  { key: 'store', title: '店舗', width: 116 },
  { key: 'code', title: '店コード', width: 86 },
  { key: 'apr', title: '4月', width: 84, align: 'right', editor: { type: 'number' }, valueFormatter: yen },
  { key: 'may', title: '5月', width: 84, align: 'right', editor: { type: 'number' }, valueFormatter: yen },
  { key: 'jun', title: '6月', width: 84, align: 'right', editor: { type: 'number' }, valueFormatter: yen },
  {
    key: 'yoy',
    title: '前年比',
    width: 92,
    align: 'right',
    editor: { type: 'number' },
    valueFormatter: ({ value }) => `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(1)}%`,
    conditionalFormat: { colorScale: { type: 'diverging', min: -20, mid: 0, max: 20 } },
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    readOnly: true,
    conditionalFormat: { chips: { 好調: 'good', 横ばい: 'neutral', 要注意: 'warning', 不振: 'critical' } },
  },
  { key: 'opened', title: '開店日', width: 116, editor: { type: 'date' } },
];
const columnGroups: GridColumnGroup[] = [{ key: 'sales', title: '売上(千円)', children: ['apr', 'may', 'jun', 'yoy'] }];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  梅田店: 'Umeda',
  難波店: 'Namba',
  三宮店: 'Sannomiya',
  京都駅前店: 'Kyoto Station',
  新宿店: 'Shinjuku',
  池袋店: 'Ikebukuro',
  横浜店: 'Yokohama',
  名古屋栄店: 'Nagoya Sakae',
  静岡店: 'Shizuoka',
  博多店: 'Hakata',
  好調: 'Strong',
  横ばい: 'Flat',
  要注意: 'Watch',
  不振: 'Weak',
  店舗: 'Store',
  店コード: 'Store code',
  '4月': 'Apr',
  '5月': 'May',
  '6月': 'Jun',
  前年比: 'YoY',
  状態: 'Status',
  開店日: 'Opened',
  '売上(千円)': 'Sales (¥1,000)',
};

export function RichCopyDemo() {
  const { lang, t } = useT();
  const [stores, setStores] = useState<Store[]>(() => trDeep(lang, initialStores, EN_WORDS));
  const [rich, setRich] = useState(true);
  const [headers, setHeaders] = useState(true);
  const [pasteKey, setPasteKey] = useState(0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={rich} onChange={(event) => setRich(event.target.checked)} />
          copyFormat="rich"
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={headers} onChange={(event) => setHeaders(event.target.checked)} />
          copyHeaders
        </label>
      </div>
      <SpreadsheetGrid
        rows={stores}
        onRowsChange={setStores}
        columns={trDeep(lang, columns, EN_WORDS)}
        columnGroups={trDeep(lang, columnGroups, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={340}
        theme="class"
        copyFormat={rich ? 'rich' : 'text'}
        copyHeaders={headers}
      />
      <div className="flex items-center justify-between text-sm text-fd-muted-foreground">
        <span>
          {t(
            '範囲を選んで Ctrl/Cmd+C → 下の枠をクリックして Ctrl/Cmd+V(Excel・スプレッドシート・メールでも試せます)',
            'Select a range and press Ctrl/Cmd+C, then click the box below and press Ctrl/Cmd+V (you can also try Excel, a spreadsheet or an email)',
          )}
        </span>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => setPasteKey((key) => key + 1)}
        >
          {t('枠を空にする', 'Clear the box')}
        </button>
      </div>
      <div
        key={pasteKey}
        contentEditable
        suppressContentEditableWarning
        aria-label={t('貼り付けて試す', 'Paste here to try')}
        className="min-h-24 overflow-auto rounded-md border border-dashed bg-white p-3 text-sm text-black"
      />
    </div>
  );
}