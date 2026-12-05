'use client';

// サイズ(高さ)ガイドのデモ。height="100%" で、バー込みのグリッド全体が親(点線枠)に収まり、
// バーを除いた残りがスクロール領域になることを示す。親の高さとバー表示をその場で切り替えられる。
import { useMemo, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Row = { id: number; name: string; qty: number };

const ROW_COUNT = 1_000;

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 90, align: 'right' },
  { key: 'name', title: '品目名', width: 220 },
  {
    key: 'qty',
    title: '在庫数',
    width: 120,
    align: 'right',
    valueFormatter: numberFormatter(),
  },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '品目名': 'Item',
  '在庫数': 'Stock',
};

function buildRows(lang: Lang): Row[] {
  return Array.from({ length: ROW_COUNT }, (_, i) => ({
    id: i + 1,
    name: lang === 'en' ? `Sample item ${i + 1}` : `サンプル品目 ${i + 1}`,
    qty: (i * 37) % 1000,
  }));
}

export function SizingDemo() {
  const { lang, t } = useT();
  const rows = useMemo(() => buildRows(lang), [lang]);
  const [parentHeight, setParentHeight] = useState(360);
  const [showBars, setShowBars] = useState(true);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          {t('親の高さ', 'Parent height')}
          <input
            type="range"
            min={200}
            max={560}
            step={20}
            value={parentHeight}
            onChange={(e) => setParentHeight(Number(e.target.value))}
          />
          <span className="tabular-nums">{parentHeight}px</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={showBars}
            onChange={(e) => setShowBars(e.target.checked)}
          />
          {t('トップバー / ボトムバー', 'Top bar / bottom bar')}
        </label>
        <span className="text-fd-muted-foreground">
          {ROW_COUNT.toLocaleString()} {t('行 — 点線枠が親要素です', 'rows — the dashed box is the parent element')}
        </span>
      </div>
      <div
        className="border border-dashed border-fd-border"
        style={{ height: parentHeight }}
      >
        <SpreadsheetGrid
          rows={rows}
          columns={trDeep(lang, columns, EN_WORDS)}
          localeText={lang === 'en' ? localeTextEn : undefined}
          rowKeyGetter={(row) => row.id}
          height="100%"
          showTopBar={showBars}
          showBottomBar={showBars}
          theme="class"
        />
      </div>
    </div>
  );
}