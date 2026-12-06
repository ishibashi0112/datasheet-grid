'use client';

// セルの結合のデモ: 列の spanRows(縦)と colSpan(横)、getExportData の includeCellSpans(1.16.0)。
//   部署とチームの週の予定表。部署・チームは同じ値の続く行を縦に結び(チームは部署が同じときだけ)、出張・研修・休暇は
//   始まりの曜日のセルが続く日数ぶん右の列まで広がる。縦 / 横の結合を切り替えられ、「結合の位置を見る」で
//   getExportData({ includeCellSpans: true }) の cellSpans を出す。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridExportCellSpan,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri';
type Member = {
  id: number;
  dept: string;
  team: string;
  name: string;
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  // 何日か続く予定(始まりの曜日と日数)。始まりのセルが日数ぶん右へ広がる。
  span?: { from: Day; days: number } | undefined;
};

const DAYS: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const STATES = ['在席', '在宅', '外出', '在席', '休み', '在宅', '在席'];

const MEMBERS: [string, string, string, ({ from: Day; days: number; text: string } | undefined)?][] = [
  ['営業部', '東日本', '佐藤'],
  ['営業部', '東日本', '鈴木', { from: 'tue', days: 3, text: '出張(大阪)' }],
  ['営業部', '東日本', '高橋'],
  ['営業部', '西日本', '田中'],
  ['営業部', '西日本', '伊藤', { from: 'thu', days: 2, text: '出張(福岡)' }],
  ['開発部', 'アプリ', '渡辺'],
  ['開発部', 'アプリ', '山本', { from: 'mon', days: 2, text: '研修' }],
  ['開発部', 'アプリ', '中村'],
  ['開発部', '基盤', '小林'],
  ['開発部', '基盤', '加藤'],
  ['総務部', '総務', '吉田', { from: 'wed', days: 3, text: '休暇' }],
  ['総務部', '総務', '山田'],
  ['総務部', '経理', '佐々木'],
  ['総務部', '経理', '山口'],
  ['総務部', '経理', '松本'],
];

const initialRows: Member[] = MEMBERS.map(([dept, team, name, plan], i) => {
  const row: Member = { id: i + 1, dept, team, name, mon: '', tue: '', wed: '', thu: '', fri: '' };
  DAYS.forEach((day, d) => {
    row[day] = STATES[(i * 3 + d * 2) % STATES.length]!;
  });
  if (plan) {
    const start = DAYS.indexOf(plan.from);
    // 結合で隠れる曜日にも同じ文字を入れておく(コピー・CSV は行ごと・セルごとに値を出すため)。
    for (let d = start; d < start + plan.days; d += 1) {
      row[DAYS[d]!] = plan.text;
    }
    row.span = { from: plan.from, days: plan.days };
  }
  return row;
});

const EN_WORDS: Record<string, string> = {
  部署: 'Dept',
  チーム: 'Team',
  名前: 'Name',
  月: 'Mon',
  火: 'Tue',
  水: 'Wed',
  木: 'Thu',
  金: 'Fri',
  営業部: 'Sales',
  開発部: 'Engineering',
  総務部: 'Admin',
  東日本: 'East',
  西日本: 'West',
  アプリ: 'Apps',
  基盤: 'Platform',
  総務: 'General',
  経理: 'Accounting',
  佐藤: 'Sato',
  鈴木: 'Suzuki',
  高橋: 'Takahashi',
  田中: 'Tanaka',
  伊藤: 'Ito',
  渡辺: 'Watanabe',
  山本: 'Yamamoto',
  中村: 'Nakamura',
  小林: 'Kobayashi',
  加藤: 'Kato',
  吉田: 'Yoshida',
  山田: 'Yamada',
  佐々木: 'Sasaki',
  山口: 'Yamaguchi',
  松本: 'Matsumoto',
  在席: 'In office',
  在宅: 'Remote',
  外出: 'Out',
  休み: 'Off',
  '出張(大阪)': 'Trip (Osaka)',
  '出張(福岡)': 'Trip (Fukuoka)',
  研修: 'Training',
  休暇: 'Vacation',
};

const DAY_TITLES: Record<Day, string> = { mon: '月', tue: '火', wed: '水', thu: '木', fri: '金' };

const buildColumns = (rowSpans: boolean, colSpans: boolean): GridColumn<Member>[] => [
  { key: 'dept', title: '部署', width: 90, pinned: 'left', spanRows: rowSpans },
  {
    key: 'team',
    title: 'チーム',
    width: 90,
    pinned: 'left',
    // 部署が同じときだけ結ぶ(別の部署の同じ名前のチームはつなげない)。
    spanRows: rowSpans ? ({ rowA, rowB }) => rowA.dept === rowB.dept && rowA.team === rowB.team : false,
  },
  { key: 'name', title: '名前', width: 100, pinned: 'left' },
  ...DAYS.map(
    (day): GridColumn<Member> => ({
      key: day,
      title: DAY_TITLES[day],
      width: 110,
      // 何日か続く予定は、始まりの曜日のセルが日数ぶん右の列まで広がる。
      colSpan: colSpans ? ({ row }) => (row.span?.from === day ? row.span.days : 1) : undefined,
    }),
  ),
];

export function CellSpanDemo() {
  const { lang, t } = useT();
  const grid = useRef<SpreadsheetGridHandle<Member>>(null);
  const [rows, setRows] = useState<Member[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [rowSpans, setRowSpans] = useState(true);
  const [colSpans, setColSpans] = useState(true);
  const [spans, setSpans] = useState<GridExportCellSpan[] | null>(null);

  const showSpans = () => {
    setSpans(grid.current?.getExportData({ includeCellSpans: true }).cellSpans ?? []);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={rowSpans} onChange={(event) => setRowSpans(event.target.checked)} />
          {t('縦の結合(部署・チームの spanRows)', 'Vertical merge (spanRows on Dept / Team)')}
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={colSpans} onChange={(event) => setColSpans(event.target.checked)} />
          {t('横の結合(曜日の colSpan)', 'Horizontal merge (colSpan on the days)')}
        </label>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={showSpans}>
          {t('結合の位置を見る(getExportData)', 'Show merge positions (getExportData)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={grid}
        rows={rows}
        onRowsChange={setRows}
        columns={trDeep(lang, buildColumns(rowSpans, colSpans), EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={420}
        theme="class"
        copyFormat="rich"
        find
      />
      <p className="text-sm text-fd-muted-foreground">
        {spans
          ? t(
              `cellSpans: ${spans.length} 個(先頭: ${spans
                .slice(0, 3)
                .map((span) => `行 ${span.row} 列 ${span.col} に ${span.rowSpan} × ${span.colSpan}`)
                .join('、')})`,
              `cellSpans: ${spans.length} (first: ${spans
                .slice(0, 3)
                .map((span) => `row ${span.row} col ${span.col}, ${span.rowSpan} × ${span.colSpan}`)
                .join('; ')})`,
            )
          : t(
              '名前で並べ替えると、今の並びで隣り合う同じ値だけが結ばれます。部署のセルを直すと、結合したすべての行に同じ値を書きます。',
              'Sort by Name and only equal values that are next to each other in the new order stay merged. Editing a Dept cell writes the value to every merged row.',
            )}
      </p>
    </div>
  );
}