'use client';

// 複数選択のデモ: チームのメンバー表。スキルは候補から複数選ぶ(multiple: true。列フィルターは「どれかを含む」)、担当の
//   プロジェクトは打って絞る(search: true)、メンターは候補をサーバーから取る(loadOptions。ブラウザの中の擬似サーバーで
//   300ms 待つ)。下に確定した値(配列)を出す。
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption, type GridSelectLoadOptionsParams } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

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
      reject(new DOMException('aborted', 'AbortError'));
    });
  });

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする(メンターの候補も)。
const EN_WORDS: Record<string, string> = {
  デザイン: 'Design',
  インフラ: 'Infrastructure',
  受注管理: 'Order management',
  在庫の見える化: 'Stock visibility',
  請求書の電子化: 'E-invoicing',
  勤怠システム: 'Time tracking',
  社内ポータル: 'Intranet portal',
  問い合わせ窓口: 'Help desk',
  物流の追跡: 'Shipment tracking',
  経費精算: 'Expense reports',
  採用サイト: 'Careers site',
  データ基盤: 'Data platform',
  顧客アンケート: 'Customer survey',
  会議室の予約: 'Room booking',
  青木: 'Aoki',
  石井: 'Ishii',
  上田: 'Ueda',
  遠藤: 'Endo',
  大野: 'Ono',
  加藤: 'Kato',
  木村: 'Kimura',
  小林: 'Kobayashi',
  斎藤: 'Saito',
  清水: 'Shimizu',
  '佐藤 葵': 'Aoi Sato',
  '鈴木 蓮': 'Ren Suzuki',
  '高橋 結衣': 'Yui Takahashi',
  '田中 湊': 'Minato Tanaka',
  '伊藤 陽菜': 'Hina Ito',
  名前: 'Name',
  スキル: 'Skills',
  担当のプロジェクト: 'Projects',
  'メンター(サーバー)': 'Mentors (server)',
};

const makeLoadMentors =
  (staff: readonly string[]) =>
  async ({ query, signal }: GridSelectLoadOptionsParams<Row>) => {
    await sleep(300, signal);
    const needle = query.toLowerCase();
    return staff.filter((name) => name.toLowerCase().includes(needle)).map((name) => ({ value: name, label: name }));
  };
const loadMentors = makeLoadMentors(STAFF);
const loadMentorsEn = makeLoadMentors(STAFF.map((name) => EN_WORDS[name] ?? name));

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

// 英語の列定義(trDeep は関数をそのまま残すので、メンターの候補を取る関数だけ英語の一覧のものにする)。
const columnsEn: GridColumn<Row>[] = trDeep('en', columns, EN_WORDS).map((column) =>
  column.key === 'mentors' ? { ...column, editor: { type: 'select', multiple: true, options: [], loadOptions: loadMentorsEn } } : column,
);

export function MultiSelectDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [last, setLast] = useState<string | null>(null);

  return (
    <div className="not-prose flex flex-col gap-2">
      <SpreadsheetGrid
        rows={rows}
        columns={lang === 'en' ? columnsEn : columns}
        theme="class"
        localeText={lang === 'en' ? localeTextEn : undefined}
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
        {last ?? t('(セルを直すと、行の値がここに出ます)', '(Edit a cell and the row values show up here)')}
      </div>
    </div>
  );
}