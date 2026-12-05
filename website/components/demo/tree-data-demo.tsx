'use client';

// ツリーデータのデモ(1.9.0): 部署の階層(本社 > 本部 > 部 > 課)と予算・人数。平らな rows を parentId で木にし、
//   予算と人数は aggFunc: 'sum' で子を持つ行に下の課の合計を出す。すべて開く / 閉じる・revealRow・全体フィルター
//   (当たった行とその下の行・そこまでの親)・CSV(treeIndent で字下げ)・開閉の通知のログ。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Dept = {
  id: string;
  parentId: string | null;
  name: string;
  manager: string;
  members: number;
  budget: number;
};

const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 240, editable: true },
  { key: 'manager', title: '責任者', width: 110, editable: true },
  { key: 'members', title: '人数', width: 90, align: 'right', aggFunc: 'sum', editable: true, editor: { type: 'number', min: 0, integer: true } },
  {
    key: 'budget',
    title: '予算(千円)',
    width: 140,
    align: 'right',
    aggFunc: 'sum',
    valueFormatter: numberFormatter(),
    editable: true,
    editor: { type: 'number', min: 0 },
  },
];

// 子を持つ行の人数・予算は 0(画面には下の課の合計が出る)。
const initialRows: Dept[] = [
  { id: 'hq', parentId: null, name: '本社', manager: '山本', members: 0, budget: 0 },
  { id: 'sales', parentId: 'hq', name: '営業本部', manager: '佐藤', members: 0, budget: 0 },
  { id: 'sales-east', parentId: 'sales', name: '東日本営業部', manager: '鈴木', members: 0, budget: 0 },
  { id: 'sales-east-1', parentId: 'sales-east', name: '東京第一課', manager: '高橋', members: 12, budget: 48_000 },
  { id: 'sales-east-2', parentId: 'sales-east', name: '東京第二課', manager: '田中', members: 9, budget: 36_500 },
  { id: 'sales-east-3', parentId: 'sales-east', name: '仙台課', manager: '伊藤', members: 5, budget: 18_200 },
  { id: 'sales-west', parentId: 'sales', name: '西日本営業部', manager: '渡辺', members: 0, budget: 0 },
  { id: 'sales-west-1', parentId: 'sales-west', name: '大阪課', manager: '中村', members: 10, budget: 41_000 },
  { id: 'sales-west-2', parentId: 'sales-west', name: '福岡課', manager: '小林', members: 6, budget: 22_400 },
  { id: 'dev', parentId: 'hq', name: '開発本部', manager: '加藤', members: 0, budget: 0 },
  { id: 'dev-platform', parentId: 'dev', name: '基盤開発部', manager: '吉田', members: 0, budget: 0 },
  { id: 'dev-platform-1', parentId: 'dev-platform', name: 'インフラ課', manager: '山田', members: 8, budget: 52_000 },
  { id: 'dev-platform-2', parentId: 'dev-platform', name: 'データ基盤課', manager: '佐々木', members: 7, budget: 47_300 },
  { id: 'dev-product', parentId: 'dev', name: 'プロダクト開発部', manager: '山口', members: 0, budget: 0 },
  { id: 'dev-product-1', parentId: 'dev-product', name: 'Web 課', manager: '松本', members: 11, budget: 55_800 },
  { id: 'dev-product-2', parentId: 'dev-product', name: 'モバイル課', manager: '井上', members: 6, budget: 31_000 },
  { id: 'admin', parentId: 'hq', name: '管理本部', manager: '木村', members: 0, budget: 0 },
  { id: 'admin-hr', parentId: 'admin', name: '人事部', manager: '林', members: 5, budget: 15_600 },
  { id: 'admin-fin', parentId: 'admin', name: '経理部', manager: '清水', members: 4, budget: 12_800 },
  { id: 'audit', parentId: null, name: '監査室', manager: '森', members: 3, budget: 6_400 },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  部署: 'Department',
  責任者: 'Manager',
  人数: 'People',
  '予算(千円)': 'Budget (¥1,000)',
  本社: 'Head office',
  営業本部: 'Sales division',
  東日本営業部: 'East Japan sales',
  東京第一課: 'Tokyo section 1',
  東京第二課: 'Tokyo section 2',
  仙台課: 'Sendai section',
  西日本営業部: 'West Japan sales',
  大阪課: 'Osaka section',
  福岡課: 'Fukuoka section',
  開発本部: 'Development division',
  基盤開発部: 'Platform engineering',
  インフラ課: 'Infrastructure section',
  データ基盤課: 'Data platform section',
  プロダクト開発部: 'Product engineering',
  'Web 課': 'Web section',
  モバイル課: 'Mobile section',
  管理本部: 'Administration division',
  人事部: 'Human resources',
  経理部: 'Accounting',
  監査室: 'Internal audit',
  小林: 'Kobayashi',
  加藤: 'Kato',
  吉田: 'Yoshida',
  佐々木: 'Sasaki',
  山口: 'Yamaguchi',
  松本: 'Matsumoto',
  井上: 'Inoue',
  木村: 'Kimura',
  林: 'Hayashi',
  清水: 'Shimizu',
  森: 'Mori',
};

export function TreeDataDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Dept>>(null);
  const [rows, setRows] = useState<Dept[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [log, setLog] = useState<string[]>([]);
  const [csv, setCsv] = useState<string | null>(null);
  const nameOf = (rowKey: string | number) => rows.find((row) => row.id === rowKey)?.name ?? String(rowKey);

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.expandAllTreeRows()}
        >
          {t('すべて開く', 'Expand all')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.collapseAllTreeRows()}
        >
          {t('すべて閉じる', 'Collapse all')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.revealRow('dev-platform-2')}
        >
          {t('「データ基盤課」を表示(revealRow)', 'Show “Data platform section” (revealRow)')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 hover:bg-fd-accent"
          onClick={() => setCsv(gridRef.current?.exportCsv({ treeIndent: true }) ?? '')}
        >
          {t('CSV を見る(字下げつき)', 'Show CSV (indented)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 2 }}
        onTreeRowOpenChange={({ rowKey, open }) =>
          setLog((current) =>
            [
              `onTreeRowOpenChange: ${t(`${nameOf(rowKey)} を${open ? '開いた' : '閉じた'}`, `${open ? 'opened' : 'closed'} ${nameOf(rowKey)}`)}`,
              ...current,
            ].slice(0, 4),
          )
        }
        enableGlobalFilter
        find
        totalRow
        height={420}
        theme="class"
      />
      {log.length > 0 ? (
        <ul className="text-xs text-fd-muted-foreground">
          {log.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      ) : null}
      {csv !== null ? (
        <pre className="max-h-60 overflow-auto rounded-md border p-2 text-xs">{csv.replace(/\r\n/g, '\n')}</pre>
      ) : null}
    </div>
  );
}