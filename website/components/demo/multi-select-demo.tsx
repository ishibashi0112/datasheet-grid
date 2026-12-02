'use client';

// 複数選択のデモ: チームのメンバー表。スキルは候補から複数選ぶ(multiple: true。列フィルターは「どれかを含む」)、担当の
//   プロジェクトは打って絞る(search: true)、メンターは候補をサーバーから取る(loadOptions。ブラウザの中の擬似サーバーで
//   300ms 待つ)。下に確定した値(配列)を出す。
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption, type GridSelectLoadOptionsParams } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; name: string; skills: string[]; projects: string[]; mentors: string[] };

const SKILLS: GridSelectEditorOption[] = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'react', label: 'React' },
  { value: 'solid', label: 'Solid' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'sql', label: 'SQL' },
  { value: 'design', label: 'デザイン' },
  { value: 'infra', label: 'インフラ' },
];

const PROJECTS: GridSelectEditorOption[] = [
  '受注管理',
  '在庫の見える化',
  '請求書の電子化',
  '勤怠システム',
  '社内ポータル',
  '問い合わせ窓口',
  '物流の追跡',
  '経費精算',
  '採用サイト',
  'データ基盤',
  '顧客アンケート',
  '会議室の予約',
].map((name, index) => ({ value: `P-${String(index + 1).padStart(2, '0')}`, label: name, description: `P-${String(index + 1).padStart(2, '0')}` }));

const STAFF = ['青木', '石井', '上田', '遠藤', '大野', '加藤', '木村', '小林', '斎藤', '清水', '鈴木', '中村'];

const initialRows: Row[] = [
  { id: 1, name: '佐藤 葵', skills: ['ts', 'react', 'design'], projects: ['P-01', 'P-03'], mentors: ['木村'] },
  { id: 2, name: '鈴木 蓮', skills: ['go', 'sql', 'infra'], projects: ['P-10'], mentors: [] },
  { id: 3, name: '高橋 結衣', skills: ['ts', 'solid'], projects: ['P-05', 'P-08', 'P-12'], mentors: ['石井', '中村'] },
  { id: 4, name: '田中 湊', skills: [], projects: [], mentors: [] },
  { id: 5, name: '伊藤 陽菜', skills: ['rust', 'go'], projects: ['P-07'], mentors: ['青木'] },
];

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('中断しました', 'AbortError'));
    });
  });

const loadMentors = async ({ query, signal }: GridSelectLoadOptionsParams<Row>) => {
  await sleep(300, signal);
  return STAFF.filter((name) => name.includes(query)).map((name) => ({ value: name, label: name }));
};

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 110, editable: true },
  {
    key: 'skills',
    title: 'スキル',
    width: 230,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', multiple: true, options: SKILLS },
  },
  {
    key: 'projects',
    title: '担当のプロジェクト',
    width: 230,
    editable: true,
    editor: { type: 'select', multiple: true, search: true, options: PROJECTS },
  },
  {
    key: 'mentors',
    title: 'メンター(サーバー)',
    width: 160,
    editable: true,
    // options は今の値の名前を引くためだけ(名前と値が同じなら空でよい)
    editor: { type: 'select', multiple: true, options: [], loadOptions: loadMentors },
  },
];

export function MultiSelectDemo() {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [last, setLast] = useState<string | null>(null);

  return (
    <div className="not-prose flex flex-col gap-2">
      <SpreadsheetGrid
        rows={rows}
        columns={columns}
        theme="class"
        onRowsChange={(next) => {
          const changed = next.find((row, index) => row !== rows[index]);
          if (changed) {
            const { skills, projects, mentors } = changed;
            setLast(`${changed.name}: ${JSON.stringify({ skills, projects, mentors })}`);
          }
          setRows(next);
        }}
        rowKeyGetter={(row) => row.id}
        height={250}
      />
      <div className="min-h-[2.5rem] rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
        {last ?? '(セルを直すと、行の値がここに出ます)'}
      </div>
    </div>
  );
}