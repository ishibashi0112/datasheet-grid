'use client';

// トップページのヒーローの表: 上のタブで場面ごとの表を切り替える(見た目と文言は 2026-12-04 のプレビューのとおり)。
//   最初の「業務アプリ」はふつうに import してサーバーでも描き、ほかのタブは開いたときに読む(next/dynamic)。
//   タブを替えたら前の表は外す(key をタブの id に)。表を同時に置かない。
import { useRef, useState, type ComponentType, type KeyboardEvent } from 'react';
import dynamic from 'next/dynamic';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { BusinessGrid } from './business-grid';
import { Placeholder } from './shared';

const loading = () => <Placeholder>表を読み込んでいます…</Placeholder>;
const PlainGrid = dynamic(() => import('./plain-grid').then((m) => m.PlainGrid), { ssr: false, loading });
const GroupGrid = dynamic(() => import('./group-grid').then((m) => m.GroupGrid), { ssr: false, loading });
const TreeGrid = dynamic(() => import('./tree-grid').then((m) => m.TreeGrid), { ssr: false, loading });
const DiffGrid = dynamic(() => import('./diff-grid').then((m) => m.DiffGrid), { ssr: false, loading });
const LedgerGrid = dynamic(() => import('./ledger-grid').then((m) => m.LedgerGrid), { ssr: false, loading });
const ServerGrid = dynamic(() => import('./server-grid').then((m) => m.ServerGrid), { ssr: false, loading });
const MillionGrid = dynamic(() => import('./million-grid').then((m) => m.MillionGrid), { ssr: false, loading });

type Scenario = { id: string; label: string; rows: string; caption: string; Grid: ComponentType };

const SCENARIOS: Scenario[] = [
  {
    id: 'business',
    label: '業務アプリ',
    rows: '100,000 行',
    caption:
      'セルを選んでそのまま打つと編集。範囲を選ぶと下のバーに合計、右下の ■ を引くと連続データ、Ctrl+F で検索。直したセルには未保存の印(左上の三角)が付きます。',
    Grid: BusinessGrid,
  },
  {
    id: 'plain',
    label: '標準',
    rows: '100,000 行',
    caption: '渡しているのは rows / columns / onRowsChange だけ。これだけで、編集・範囲選択・コピー & ペースト・並べ替え・フィルター・元に戻すが動きます。',
    Grid: PlainGrid,
  },
  {
    id: 'group',
    label: 'グループ集計',
    rows: '地域 → 担当',
    caption: '地域と担当でまとめて小計を出します。行の先頭の印で開閉、いちばん下は合計行です。',
    Grid: GroupGrid,
  },
  {
    id: 'tree',
    label: 'ツリー',
    rows: '3 段の木',
    caption: '親子のある行。親の行には下の行の工数の合計が出ます。作業の名前の左の印で開閉できます。',
    Grid: TreeGrid,
  },
  {
    id: 'diff',
    label: '差分',
    rows: '11 月 → 12 月',
    caption: '11 月の表と比べて、変わったセル・増えた行・消えた行を色で出します。下のバーの ▲ ▼ で変更を順に回れます。',
    Grid: DiffGrid,
  },
  {
    id: 'ledger',
    label: '帳票',
    rows: 'ラベル行つき',
    caption: '見出しの行を表に混ぜるラベル行。下へスクロールしても、今の見出しが上に留まります。',
    Grid: LedgerGrid,
  },
  {
    id: 'server',
    label: 'サーバー連携',
    rows: '50,000 行(サーバー)',
    caption:
      '行はサーバーから 100 行ずつ取ります。並べ替えとフィルターもサーバーで行い、直したセルはサーバーへ書き戻します(保存中と保存済みの印が出ます)。',
    Grid: ServerGrid,
  },
  {
    id: 'million',
    label: '100 万行',
    rows: '1,000,000 行',
    caption: 'スクロールバーを掴んで動かすと、行番号の吹き出しが出ます。Ctrl+End で末尾へ。',
    Grid: MillionGrid,
  },
];

export function HeroShowcase() {
  const [activeId, setActiveId] = useState(SCENARIOS[0].id);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIndex = Math.max(
    0,
    SCENARIOS.findIndex((scenario) => scenario.id === activeId),
  );
  const active = SCENARIOS[activeIndex];
  const Grid = active.Grid;

  // ← → で隣のタブへ(選ぶのも一緒に。Home / End は端へ)。WAI-ARIA のタブのパターン。
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = SCENARIOS.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? activeIndex === last
          ? 0
          : activeIndex + 1
        : event.key === 'ArrowLeft'
          ? activeIndex === 0
            ? last
            : activeIndex - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setActiveId(SCENARIOS[next].id);
    const tab = tabRefs.current[next];
    tab?.focus();
    tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  return (
    // min-w-0: CSS grid のアイテムとして置かれるので、表の列の合計幅が親の列を押し広げないようにする
    //   (外すとスマホでページが横にはみ出す)。
    // 表の枠の高さ: 広い画面は 535px(上のバー 40px + スクロール領域 460px + 下のバー)。狭い画面は上と下のバーが
    //   折り返して高くなるので 590px(スクロール領域は 420px ほど)。どのタブも同じ高さにして、タブを替えてもページが動かないようにする。
    <div className="flex min-w-0 flex-col gap-2 lg:col-span-2">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="表の切り替え"
          className="flex min-w-0 gap-0.5 overflow-x-auto rounded-[10px] bg-fd-muted p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SCENARIOS.map((scenario, index) => {
            const selected = scenario.id === activeId;
            return (
              <button
                key={scenario.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`hero-tab-${scenario.id}`}
                aria-selected={selected}
                aria-controls="hero-tabpanel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveId(scenario.id)}
                onKeyDown={onTabKeyDown}
                className={
                  'shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ' +
                  (selected
                    ? 'bg-fd-background text-fd-foreground shadow-sm dark:bg-fd-accent'
                    : 'text-fd-muted-foreground hover:text-fd-foreground')
                }
              >
                {scenario.label}
              </button>
            );
          })}
        </div>
        <span className="hidden shrink-0 whitespace-nowrap text-xs tabular-nums text-fd-muted-foreground min-[560px]:inline">
          {active.rows}
        </span>
      </div>
      {/* text-sm: 表の文字は 14px(プレビューと同じ。列幅はこの大きさで 1,104px に収まるように決めてある) */}
      <div
        role="tabpanel"
        id="hero-tabpanel"
        aria-labelledby={`hero-tab-${active.id}`}
        className="h-[590px] min-w-0 text-sm md:h-[535px]"
      >
        <Grid key={active.id} />
      </div>
      {/* 説明は 2 行ぶん(狭い画面は 3 行ぶん)の高さを取り、タブで文の長さが変わってもページが動かないようにする */}
      <p className="min-h-[4.875em] text-[12.5px] md:min-h-[3.25em] leading-relaxed text-fd-muted-foreground">{active.caption}</p>
    </div>
  );
}