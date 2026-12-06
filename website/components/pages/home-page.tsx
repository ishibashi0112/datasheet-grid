import Link from 'next/link';
import type { Metadata } from 'next';
import { HeroShowcase } from '@/components/demo/hero-showcase';
import { HeroActions } from '@/components/hero-actions';
import { homeImage, homeJsonLd, homeShareTitle, homeTitle, languageAlternates, siteDescription, siteOpenGraph } from '@/lib/seo';
import { withLang, type Lang } from '@/lib/i18n';

// 変更(SEO): 検索結果の名前は「React / Solid」「データグリッド」の語を入れたもの、共有のカードは打ち出しの言葉。
//   共有の画像は app/og/home/[image]/route.tsx(2026-12-05 英語版で言語ごとに)。
export function homeMetadata(lang: Lang): Metadata {
  return {
    title: { absolute: homeTitle[lang] },
    description: siteDescription[lang],
    alternates: languageAlternates('/', lang),
    openGraph: {
      ...siteOpenGraph(lang),
      title: homeShareTitle[lang],
      description: siteDescription[lang],
      url: withLang(lang, '/'),
      images: homeImage(lang),
    },
  };
}

// 追加(英語版): 文言は日本語と英語の対で持つ(表の区分や URL は 1 つ)。
type Text = Record<Lang, string>;

// 変更(F-1 / 打ち出し): ヒーローは「有料級の機能を MIT で」を言い切り、直下に根拠(他にない 7 つ → 他社比較表)を置く。
const PROOF_CHIPS: Record<Lang, string[]> = {
  ja: ['SSRM(サーバーサイド行モデル)', '行グルーピング + 集計', 'Master/Detail', '範囲選択 + コピペ', 'set フィルター'],
  en: ['SSRM (server-side row model)', 'Row grouping + aggregation', 'Master/Detail', 'Range selection + copy & paste', 'Set filter'],
};

const BULLETS: Record<Lang, string[]> = {
  ja: [
    '100 万行対応の仮想化 + 3 ペイン固定列',
    'Excel ライクな編集・undo/redo(IME 対応)',
    'Tailwind / Mantine / HeroUI と共存する CSS 設計',
  ],
  en: [
    'Virtualized for a million rows + 3-pane pinned columns',
    'Excel-like editing and undo/redo (IME-aware)',
    'CSS that coexists with Tailwind / Mantine / HeroUI',
  ],
};

// 他にない 7 つ(他社グリッドに相当機能が無い、または日本語環境で差が出るもの)。1.13.0 で範囲の飾りと差分の表示を足した。
const UNIQUE: { kicker: string; title: Text; body: Text; href: string }[] = [
  {
    kicker: 'IME',
    title: { ja: 'IME に強い編集', en: 'IME-friendly editing' },
    body: {
      ja: '変換中の Enter でセルを確定しない。IME をオンのまま直接入力(imeDirectInput)。文節単位の折り返し。',
      en: 'Enter during IME composition never commits the cell. Type straight in with the IME on (imeDirectInput). Japanese text wraps at phrase boundaries.',
    },
    href: '/docs/guides/editing',
  },
  {
    kicker: 'LABEL ROW',
    title: { ja: 'ラベル行', en: 'Label rows' },
    body: {
      ja: '見出し / 区切り行を rows に混ぜて全幅の帯で描画。ヘッダー直下への固定(sticky)にも対応。',
      en: 'Mix heading and separator rows into rows and draw them as full-width bands. They can stick right under the header too.',
    },
    href: '/docs/guides/label-rows',
  },
  {
    kicker: 'SCROLL HINT',
    title: { ja: 'スクロール位置インジケーター', en: 'Scroll position indicator' },
    body: {
      ja: '100 万行でも「今どの行か」を見失わない行番号バブルとルーラー、ジャンプ先プレビュー。',
      en: 'A row-number bubble, a ruler and a jump preview, so you never lose your place, even in a million rows.',
    },
    href: '/docs/guides/scroll-hint',
  },
  {
    kicker: 'SSRM',
    title: { ja: '書き戻し付き SSRM', en: 'SSRM with write-back' },
    body: {
      ja: 'サーバー取得だけでなく、セル編集の書き戻し(楽観更新と失敗時ロールバック)まで内蔵。',
      en: 'Not just fetching from the server: cell edits are written back too, with optimistic updates and rollback on failure.',
    },
    href: '/docs/guides/ssrm',
  },
  {
    kicker: 'CSS',
    title: { ja: '共存する CSS 設計', en: 'CSS that coexists' },
    body: {
      ja: 'Tailwind v3 / v4、Mantine、HeroUI、StyleX と衝突しない未レイヤー・単一クラスの基底スタイル。',
      en: 'Unlayered, single-class base styles that don\'t clash with Tailwind v3 / v4, Mantine, HeroUI or StyleX.',
    },
    href: '/docs/guides/theming',
  },
  {
    kicker: 'DIFF',
    title: { ja: '差分の表示', en: 'Diff view' },
    body: {
      ja: '前の版の行と比べ、変更のセル・追加の行・削除の行を色で。下のバーの ▲ ▼ で変更を順に回れる。',
      en: 'Compare with an earlier version of the rows and color changed cells, added rows and removed rows. Step through the changes with ▲ ▼ in the bottom bar.',
    },
    href: '/docs/guides/diff-view',
  },
  {
    kicker: 'DECORATIONS',
    title: { ja: '範囲の飾り', en: 'Range decorations' },
    body: {
      ja: '行と列のキーで決めた範囲に名札つきの枠。並べ替えても付いていき、確認中・編集中の目印に。',
      en: 'Labeled frames around ranges given by row and column keys. They follow sorting, so they work as "in review" or "being edited" markers.',
    },
    href: '/docs/guides/range-decorations',
  },
];

// 他社比較(各社の区分は 2026-12-06 時点の公式ドキュメントの把握 = AG Grid 36.3 / MUI X 9.19 / Handsontable 19.0。価格は記載しない)。
type Tier = 'mit' | 'free' | 'paid' | 'ent' | 'none';
// notes はセルの下に小さく添える注記(列 index は cells と同じ)。
// feature は [日本語, 英語]。cells と notes の日本語の言葉は英語の表示で COMPARE_WORDS_EN に置き換える。
type CompareRow = {
  feature: [string, string];
  cells: [string, string, string, string];
  tiers: [Tier, Tier, Tier, Tier];
  notes?: Partial<Record<0 | 1 | 2 | 3, string>>;
};
const COMPARE_HEADERS: Record<Lang, string[]> = {
  ja: ['機能', 'SpreadsheetGrid', 'AG Grid', 'Handsontable', 'MUI X Data Grid'],
  en: ['Feature', 'SpreadsheetGrid', 'AG Grid', 'Handsontable', 'MUI X Data Grid'],
};
const COMPARE_WORDS_EN: Record<string, string> = {
  商用有料: 'Commercial',
  近い機能: 'Similar',
  'MIT(任意ライター)': 'MIT (any writer)',
  'MIT(明示)': 'MIT (stated)',
  明示なし: 'Not stated',
  'MIT(独自)': 'MIT (unique)',
  'コピー単体は Community': 'Copy alone is Community',
  'dataProvider(17.1〜)': 'dataProvider (17.1+)',
  'ページ単位の取得は Community': 'Page-based fetching is Community',
  'Filter by value 相当': 'Like "Filter by value"',
  'isAnyOf 演算子は Community': 'isAnyOf operator is Community',
  'exportFile(17.1〜)': 'exportFile (17.1+)',
  'IME の説明あり': 'IME documented',
  'imeFastEdit。変換中の Enter は明示なし': 'imeFastEdit; Enter during composition not stated',
};
function compareWord(lang: Lang, word: string): string {
  return lang === 'en' ? (COMPARE_WORDS_EN[word] ?? word) : word;
}
const COMPARE: CompareRow[] = [
  { feature: ['仮想化(〜100 万行)', 'Virtualization (up to 1M rows)'], cells: ['MIT', 'Community', '商用有料', 'Community'], tiers: ['mit', 'free', 'paid', 'free'] },
  { feature: ['列ピン留め(3 ペイン)', 'Pinned columns (3 panes)'], cells: ['MIT', 'Community', '商用有料', 'Pro'], tiers: ['mit', 'free', 'paid', 'ent'] },
  { feature: ['範囲選択 + コピー & ペースト', 'Range selection + copy & paste'], cells: ['MIT', 'Enterprise', '商用有料', 'Premium'], tiers: ['mit', 'ent', 'paid', 'ent'], notes: { 3: 'コピー単体は Community' } },
  { feature: ['行グルーピング + 集計', 'Row grouping + aggregation'], cells: ['MIT', 'Enterprise', '—', 'Premium'], tiers: ['mit', 'ent', 'none', 'ent'] },
  { feature: ['Master/Detail(展開行)', 'Master/Detail (expandable rows)'], cells: ['MIT', 'Enterprise', '—', 'Pro'], tiers: ['mit', 'ent', 'none', 'ent'] },
  // 追加(2026-12-03): ツリーデータ(1.9.0)。Handsontable は nestedRows。
  { feature: ['ツリーデータ', 'Tree data'], cells: ['MIT', 'Enterprise', '商用有料', 'Pro'], tiers: ['mit', 'ent', 'paid', 'ent'] },
  // 変更(2026-12-03): Handsontable は 17.1 から dataProvider(楽観更新と失敗時の戻し付き)、MUI X はページ単位の取得なら Community。
  {
    feature: ['サーバーサイド行モデル(+ 書き戻し)', 'Server-side row model (+ write-back)'],
    cells: ['MIT', 'Enterprise', '商用有料', 'Pro'],
    tiers: ['mit', 'ent', 'paid', 'ent'],
    notes: { 2: 'dataProvider(17.1〜)', 3: 'ページ単位の取得は Community' },
  },
  // 変更(2026-12-03): MUI X は値をいくつか選ぶ isAnyOf 演算子が Community にある(近い機能)。
  {
    feature: ['set フィルター(値の一覧で絞り込み)', 'Set filter (pick from a list of values)'],
    cells: ['MIT', 'Enterprise', '商用有料', '近い機能'],
    tiers: ['mit', 'ent', 'paid', 'free'],
    notes: { 2: 'Filter by value 相当', 3: 'isAnyOf 演算子は Community' },
  },
  { feature: ['フィルター管理パネル', 'Filter management panel'], cells: ['MIT', 'Enterprise', '—', 'Pro'], tiers: ['mit', 'ent', 'none', 'ent'] },
  { feature: ['コンテキストメニュー', 'Context menu'], cells: ['MIT', 'Enterprise', '商用有料', '—'], tiers: ['mit', 'ent', 'paid', 'none'] },
  // 変更(2026-12-03): MUI X の元に戻す / やり直すは Premium。
  { feature: ['undo / redo', 'Undo / redo'], cells: ['MIT', 'Community', '商用有料', 'Premium'], tiers: ['mit', 'free', 'paid', 'ent'] },
  { feature: ['行ドラッグ並び替え', 'Reorder rows by dragging'], cells: ['MIT', 'Community', '商用有料', 'Pro'], tiers: ['mit', 'free', 'paid', 'ent'] },
  // 変更(2026-12-06): Handsontable は 17.1 から Excel への書き出し(exportFile。ExcelJS を渡す)、19.0 で XLSX の処理を内蔵。
  {
    feature: ['Excel エクスポート', 'Excel export'],
    cells: ['MIT(任意ライター)', 'Enterprise', '商用有料', 'Premium'],
    tiers: ['mit', 'ent', 'paid', 'ent'],
    notes: { 2: 'exportFile(17.1〜)' },
  },
  // 変更(2026-12-06): Handsontable は公式ドキュメントに IME support のページがある(選んだセルに IME のまま打ち始める imeFastEdit。変換中の Enter の扱いは書いていない)。
  {
    feature: ['IME 対応の編集(変換中 Enter を確定しない)', 'IME-aware editing (Enter during composition doesn\'t commit)'],
    cells: ['MIT(明示)', '明示なし', 'IME の説明あり', '明示なし'],
    tiers: ['mit', 'none', 'paid', 'none'],
    notes: { 2: 'imeFastEdit。変換中の Enter は明示なし' },
  },
  { feature: ['ラベル行 / スクロール位置インジケーター', 'Label rows / scroll position indicator'], cells: ['MIT(独自)', '—', '—', '—'], tiers: ['mit', 'none', 'none', 'none'] },
];

const TIER_CLASS: Record<Tier, string> = {
  mit: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  free: 'bg-fd-muted text-fd-muted-foreground',
  paid: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  ent: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  none: 'text-fd-muted-foreground',
};

const FEATURES: { title: Text; body: Text; href: string }[] = [
  {
    title: { ja: '仮想化', en: 'Virtualization' },
    body: { ja: '〜100 万行をスムーズに', en: 'Smooth up to 1M rows' },
    href: '/docs/guides/large-data',
  },
  {
    title: { ja: '編集', en: 'Editing' },
    body: { ja: 'エディタ 8 種 + バリデーション', en: '8 editors + validation' },
    href: '/docs/guides/editing',
  },
  {
    title: { ja: 'SSRM', en: 'SSRM' },
    body: { ja: 'サーバ取得 + 書き戻し', en: 'Server fetching + write-back' },
    href: '/docs/guides/ssrm',
  },
  {
    title: { ja: 'グルーピング', en: 'Grouping' },
    body: { ja: '階層 + 集計', en: 'Nested + aggregation' },
    href: '/docs/guides/grouping',
  },
];

const TEXT = {
  ja: {
    heading: ['有料グリッドの機能を、', 'MIT で。'],
    lead: 'サーバーサイド行モデル、行グルーピングと集計、Master/Detail、範囲選択とクリップボード。AG Grid なら Enterprise の機能が、ライセンス不要で使えます。React と Solid のどちらでも、同じ props・同じ見た目・同じ機能です。下のグリッドは実物です。上のタブで表を切り替えて、触ってみてください。',
    proofLabel: 'MIT で使える有料級の機能',
    uniqueHeading: '他にない 7 つ',
    uniqueLead: 'ほかのグリッドに無いもの、日本の業務アプリで差が出るところ。',
    compareHeading: '他社なら有料の機能が、MIT で使えます',
    compareLead:
      '各社の区分は 2026-12-06 時点の公式ドキュメント(AG Grid 36.3 / MUI X 9.19 / Handsontable 19.0)によるものです。価格は記載していません。相違があればお知らせください。',
    compareNote:
      'SpreadsheetGrid の「MIT」はすべて追加ライセンス不要。AG Grid の Community は MIT、Enterprise は商用ライセンス。Handsontable は非商用のみ無料。MUI X の Community は MIT、Pro / Premium は商用ライセンス。',
  },
  en: {
    heading: ['Enterprise grid features,', 'under MIT.'],
    lead: 'Server-side row model, row grouping and aggregation, master/detail, range selection and the clipboard: the features AG Grid keeps in Enterprise, with no license key. React and Solid get the same props, the same look and the same features. The grid below is the real thing. Switch tables with the tabs above it and give it a try.',
    proofLabel: 'Paid-tier features you get under MIT',
    uniqueHeading: '7 things you won\'t find elsewhere',
    uniqueLead: 'What other grids don\'t have, and what makes a difference in Japanese business apps.',
    compareHeading: 'Features others charge for, under MIT',
    compareLead:
      'Tiers follow each vendor\'s official documentation as of 2026-12-06 (AG Grid 36.3 / MUI X 9.19 / Handsontable 19.0). Prices are not listed. Please let us know if anything is off.',
    compareNote:
      'Every "MIT" for SpreadsheetGrid needs no extra license. AG Grid Community is MIT and Enterprise is a commercial license. Handsontable is free for non-commercial use only. MUI X Community is MIT and Pro / Premium are commercial licenses.',
  },
} satisfies Record<Lang, unknown>;

// トップページ(2026-12-05 英語版から言語ごと。日本語は app/(ja)/(home)、英語は app/en/(home) が呼ぶ)。
export function HomePage({ lang }: { lang: Lang }) {
  const text = TEXT[lang];
  return (
    <main className="flex flex-1 flex-col">
      {/* 追加(SEO): サイト名(検索結果の「Vercel」の代わり)とライブラリの情報を Google に伝える構造化データ */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd(lang)).replace(/</g, '\\u003c') }}
      />
      {/* 変更(2026-12-04 デモの見直し): ヒーローを 2 段に。上の段は文章(左)とチップ・箇条書き(右、下端をそろえる)、
            下の段は横いっぱいの表(上のタブで場面ごとの表を切り替える)。lg より狭い画面は 文章 → チップと箇条書き → 表 の順。 */}
      <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-7 px-6 py-12 lg:grid-cols-[7fr_5fr] lg:items-end lg:py-16">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-widest text-emerald-600 dark:text-emerald-400">
            MIT LICENSE / REACT · SOLID / TYPESCRIPT
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            <span className="inline-block">{text.heading[0]}</span>
            {lang === 'en' ? ' ' : null}
            <span className="inline-block">{text.heading[1]}</span>
          </h1>
          <p className="mt-4 text-fd-muted-foreground">{text.lead}</p>
          {/* 変更(Solid を対等に): React / Solid を選ぶと StackBlitz とインストールのコマンドがそのフレームワークになる */}
          <HeroActions lang={lang} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <ul className="flex flex-wrap gap-1.5" aria-label={text.proofLabel}>
            {PROOF_CHIPS[lang].map((text) => (
              <li
                key={text}
                className="rounded-full border border-emerald-600/40 px-2.5 py-0.5 text-xs text-fd-foreground dark:border-emerald-400/40"
              >
                {text}
              </li>
            ))}
          </ul>
          <ul className="space-y-1.5 text-sm">
            {BULLETS[lang].map((text) => (
              <li key={text} className="flex items-start gap-2">
                <span
                  aria-hidden
                  className="mt-0.5 text-emerald-600 dark:text-emerald-400"
                >
                  ▣
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <HeroShowcase lang={lang} />
      </div>

      {/* 他にない 7 つ */}
      <section className="border-t" aria-labelledby="unique-heading">
        <div className="mx-auto w-full max-w-6xl px-6 py-10">
          <h2 id="unique-heading" className="text-lg font-semibold">
            {text.uniqueHeading}
          </h2>
          <p className="mt-1 text-sm text-fd-muted-foreground">{text.uniqueLead}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {UNIQUE.map((item) => (
              <Link
                key={item.kicker}
                href={withLang(lang, item.href)}
                className="group rounded-xl border border-fd-border p-4 transition-colors hover:bg-fd-accent"
              >
                <p className="text-[10px] font-bold tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
                  {item.kicker}
                </p>
                <p className="mt-1 text-sm font-semibold group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                  {item.title[lang]}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-fd-muted-foreground">{item.body[lang]}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 他社比較 */}
      <section className="border-t" aria-labelledby="compare-heading">
        <div className="mx-auto w-full max-w-6xl px-6 py-10">
          <h2 id="compare-heading" className="text-lg font-semibold">
            {text.compareHeading}
          </h2>
          <p className="mt-1 text-sm text-fd-muted-foreground">{text.compareLead}</p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr>
                  {COMPARE_HEADERS[lang].map((header, index) => (
                    <th
                      key={header}
                      scope="col"
                      className={
                        'border-b border-fd-border px-3 py-2 text-left text-xs font-medium text-fd-muted-foreground' +
                        (index === 1 ? ' bg-emerald-50 dark:bg-emerald-950/30' : '')
                      }
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.feature[0]}>
                    <th scope="row" className="border-b border-fd-border px-3 py-2 text-left font-normal">
                      {lang === 'en' ? row.feature[1] : row.feature[0]}
                    </th>
                    {row.cells.map((cell, index) => (
                      <td
                        key={COMPARE_HEADERS.ja[index + 1]}
                        className={
                          'border-b border-fd-border px-3 py-2 whitespace-nowrap' +
                          (index === 0 ? ' bg-emerald-50 dark:bg-emerald-950/30' : '')
                        }
                      >
                        <span className={'rounded px-1.5 py-0.5 text-xs ' + TIER_CLASS[row.tiers[index]]}>{compareWord(lang, cell)}</span>
                        {row.notes?.[index as 0 | 1 | 2 | 3] ? (
                          <span className="mt-1 block text-[11px] text-fd-muted-foreground">{compareWord(lang, row.notes[index as 0 | 1 | 2 | 3] ?? '')}</span>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-fd-muted-foreground">{text.compareNote}</p>
        </div>
      </section>

      <div className="border-t">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 divide-x divide-fd-border md:grid-cols-4">
          {FEATURES.map((feature) => (
            <Link
              key={feature.href}
              href={withLang(lang, feature.href)}
              className="group px-5 py-4 transition-colors hover:bg-fd-accent"
            >
              <p className="text-sm font-semibold group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                {feature.title[lang]}
              </p>
              <p className="text-xs text-fd-muted-foreground">{feature.body[lang]}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
