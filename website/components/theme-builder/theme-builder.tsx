'use client';

// テーマビルダー(F-4。2026-12-05 にブランドカラー起点へ作り直し): ブランドカラー 1 色から、ライトとダークの配色を同時に作り、
//   実物のグリッドで並べて確かめ、CSS 変数を書き出すページ。
//   - 決めるのはブランドカラー・グレーの色味・ブランドの出し方(控えめ / 標準 / しっかり)と角丸 / 密度 / 文字サイズ。
//     面・文字・見出し・罫線・外枠は「詳しく」でモードごとに上書きできる(今までの 6 色はここ)。色の計算は brand-theme.ts。
//   - 読みにくい組み合わせ(WCAG のコントラスト比が足りないもの)は、色相と彩度を保って明るさだけを動かして直し、直したことを出す。
//   - 出力は公開のトークン(--ssg-*)だけ。ライトはライブラリ本体と同じセレクタ(.ssg-root + ポータル root + .ssg-ask)、ダークは
//     .ssg-theme-dark と theme="class" のときの祖先の .dark / [data-theme="dark"]。プレビューは同じ CSS を <style> で流し込むので、
//     ポップオーバー / メニューまで実物と同じ見え方になる。
//   - 状態は URL(クエリ)に載せて共有できる(ssr: false で読み込むため、初期状態を URL から直接作れる)。作り直す前の共有 URL
//     (?a=…&h=…&c=…)も開け、その 6 色は「詳しく」に入る。
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridDensity,
  type RowSelectionModel,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { pick, withLang, type Lang } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';
import { buildBrandTheme, buildCss, grayRamp, type Mode, type OverrideKey, type Strength } from './brand-theme';
import { contrast, isHex, luminance } from './color';

type Overrides = Record<Mode, Partial<Record<OverrideKey, string>>>;

type ThemeState = {
  brand: string;
  tint: number;
  strength: Strength;
  overrides: Overrides;
  radius: number;
  density: GridDensity;
  font: number;
};

type PresetKey = 'default' | 'mantine' | 'heroui' | 'biz' | 'excel';

const NO_OVERRIDES: Overrides = { light: {}, dark: {} };

// 見本の組み合わせ(ブランドカラーと形)。作り直す前の「ダーク(既定)」は、ダークをいつも作るので無くした。
const PRESETS: Record<PresetKey, { label: string; labelEn: string; state: ThemeState }> = {
  default: {
    label: '既定',
    labelEn: 'Default',
    state: { brand: '#3461c9', tint: 30, strength: 'standard', overrides: NO_OVERRIDES, radius: 8, density: 'standard', font: 13 },
  },
  mantine: {
    label: 'Mantine 風',
    labelEn: 'Mantine-like',
    state: { brand: '#228be6', tint: 0, strength: 'subtle', overrides: NO_OVERRIDES, radius: 4, density: 'standard', font: 14 },
  },
  heroui: {
    label: 'HeroUI 風',
    labelEn: 'HeroUI-like',
    state: { brand: '#006fee', tint: 15, strength: 'standard', overrides: NO_OVERRIDES, radius: 12, density: 'comfortable', font: 14 },
  },
  biz: {
    label: '業務グレー',
    labelEn: 'Business gray',
    state: { brand: '#475569', tint: 60, strength: 'subtle', overrides: NO_OVERRIDES, radius: 2, density: 'compact', font: 12 },
  },
  excel: {
    label: 'Excel 風',
    labelEn: 'Excel-like',
    state: { brand: '#107c41', tint: 0, strength: 'subtle', overrides: NO_OVERRIDES, radius: 0, density: 'compact', font: 12.5 },
  },
};

// ブランドカラーの見本(色だけを変える)。
const SWATCHES: { name: string; nameEn: string; color: string }[] = [
  { name: '既定の青', nameEn: 'Default blue', color: '#3461c9' },
  { name: '空色', nameEn: 'Sky', color: '#228be6' },
  { name: '藍', nameEn: 'Indigo', color: '#1e3a8a' },
  { name: '緑', nameEn: 'Green', color: '#107c41' },
  { name: 'ティール', nameEn: 'Teal', color: '#0d9488' },
  { name: '紫', nameEn: 'Purple', color: '#7c3aed' },
  { name: '赤', nameEn: 'Red', color: '#e60012' },
  { name: '橙', nameEn: 'Orange', color: '#f97316' },
  { name: '黄', nameEn: 'Yellow', color: '#facc15' },
  { name: 'グレー', nameEn: 'Slate', color: '#475569' },
];

const STRENGTHS: { id: Strength; label: string; labelEn: string; hint: string; hintEn: string }[] = [
  { id: 'subtle', label: '控えめ', labelEn: 'Subtle', hint: '選択・アクティブセル・チェックボックスだけ', hintEn: 'Selection, active cell and checkboxes only' },
  { id: 'standard', label: '標準', labelEn: 'Standard', hint: '見出しと帯(グループ行・合計行)にもうっすら', hintEn: 'A light tint on headers and bands (group / total rows) too' },
  { id: 'bold', label: 'しっかり', labelEn: 'Bold', hint: '見出しをブランドの色に', hintEn: 'Headers in the brand color' },
];

const OVERRIDE_FIELDS: { key: OverrideKey; label: string; labelEn: string; token: string }[] = [
  { key: 'surface', label: 'セル背景', labelEn: 'Cell background', token: '--ssg-cell-bg' },
  { key: 'text', label: '文字色', labelEn: 'Text', token: '--ssg-cell-text' },
  { key: 'header', label: 'ヘッダー背景', labelEn: 'Header background', token: '--ssg-header-bg' },
  { key: 'line', label: '罫線', labelEn: 'Grid lines', token: '--ssg-line' },
  { key: 'divider', label: '外枠 / 区切り', labelEn: 'Border / dividers', token: '--ssg-divider' },
];

const DENSITIES: GridDensity[] = ['compact', 'standard', 'comfortable'];
const MODES: Mode[] = ['light', 'dark'];

// ── URL との往復(共有用)──
//   b = ブランドカラー / tn = グレーの色味 / st = 出し方 / r = 角丸 / ds = 密度 / f = 文字サイズ /
//   l-s・l-t・l-h・l-l・l-d(ライト)と d-s…(ダーク)= 「詳しく」の セル背景・文字色・ヘッダー背景・罫線・外枠。
//   作り直す前の URL(b が無く a がある)は a をブランドカラーに、h / c / t / l / d を「詳しく」に入れる(c が暗ければダークへ)。
const OVERRIDE_URL: Record<OverrideKey, string> = { surface: 's', text: 't', header: 'h', line: 'l', divider: 'd' };
const STRENGTH_IDS: Strength[] = ['subtle', 'standard', 'bold'];

const encodeState = (s: ThemeState): string => {
  const params = new URLSearchParams();
  params.set('b', s.brand.slice(1));
  params.set('tn', String(s.tint));
  params.set('st', s.strength);
  params.set('r', String(s.radius));
  params.set('ds', s.density);
  params.set('f', String(s.font));
  for (const mode of MODES) {
    for (const field of OVERRIDE_FIELDS) {
      const value = s.overrides[mode][field.key];
      if (value) params.set(`${mode[0]}-${OVERRIDE_URL[field.key]}`, value.slice(1));
    }
  }
  return params.toString();
};

const decodeState = (search: string): ThemeState | null => {
  const params = new URLSearchParams(search);
  const legacy = !params.has('b') && params.has('a');
  if (!params.has('b') && !legacy) {
    return null;
  }
  const color = (key: string): string | undefined => {
    const raw = params.get(key);
    return raw && isHex(`#${raw}`) ? `#${raw.toLowerCase()}` : undefined;
  };
  const num = (key: string, fallback: number, min: number, max: number) => {
    const raw = Number(params.get(key));
    return params.has(key) && Number.isFinite(raw) && raw >= min && raw <= max ? raw : fallback;
  };
  const base = PRESETS.default.state;
  const density = params.get('ds');
  const strength = params.get('st');
  const overrides: Overrides = { light: {}, dark: {} };
  if (legacy) {
    const cell = color('c');
    const target = cell !== undefined && luminance(cell) < 0.3 ? overrides.dark : overrides.light;
    const pairs: [OverrideKey, string][] = [['surface', 'c'], ['text', 't'], ['header', 'h'], ['line', 'l'], ['divider', 'd']];
    for (const [key, param] of pairs) {
      const value = color(param);
      if (value) target[key] = value;
    }
  } else {
    for (const mode of MODES) {
      for (const field of OVERRIDE_FIELDS) {
        const value = color(`${mode[0]}-${OVERRIDE_URL[field.key]}`);
        if (value) overrides[mode][field.key] = value;
      }
    }
  }
  return {
    brand: color(legacy ? 'a' : 'b') ?? base.brand,
    tint: legacy ? 0 : num('tn', base.tint, 0, 100),
    strength: STRENGTH_IDS.includes(strength as Strength) ? (strength as Strength) : legacy ? 'subtle' : base.strength,
    overrides,
    radius: num('r', base.radius, 0, 24),
    density: DENSITIES.includes(density as GridDensity) ? (density as GridDensity) : base.density,
    font: num('f', base.font, 10, 18),
  };
};

const sameState = (a: ThemeState, b: ThemeState): boolean => encodeState(a) === encodeState(b);

// ── プレビュー用データ ──
type Row = { id: number; name: string; category: string; kind: string; qty: number; price: number; status: string; active: boolean };
// 変更(英語版): 英語のページでは同じ形の表を英語の言葉で。
const WORDS = {
  ja: {
    categories: ['電子部品', '機械部品', '化成品', '梱包材', '工具'],
    statuses: ['有効', '停止', '廃番'],
    kinds: ['新規', '定番'],
    item: '品目',
    titles: { name: '品目名', category: 'カテゴリ', kind: '区分', qty: '在庫数', price: '単価', status: '状態', active: '有効' },
  },
  en: {
    categories: ['Electronics', 'Mechanical', 'Chemicals', 'Packaging', 'Tools'],
    statuses: ['Active', 'Paused', 'Retired'],
    kinds: ['New', 'Regular'],
    item: 'ITEM',
    titles: { name: 'Item', category: 'Category', kind: 'Type', qty: 'Stock', price: 'Unit price', status: 'Status', active: 'Active' },
  },
} satisfies Record<Lang, unknown>;
const buildRows = (lang: Lang): Row[] => {
  const w = WORDS[lang];
  return Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    name: `${w.item}-${String(i + 1).padStart(4, '0')}`,
    category: w.categories[(i * 7) % w.categories.length],
    kind: w.kinds[i % 5 === 1 ? 0 : 1],
    qty: ((i * 37) % 90) * 10,
    price: 120 + ((i * 53) % 400) * 5,
    status: w.statuses[i % 11 === 0 ? 2 : i % 4 === 0 ? 1 : 0],
    active: i % 3 !== 0,
  }));
};
// ブランドの色が並べた 2 つの表でも見えるように、データバーとチップの列を前に置く。
const buildColumns = (lang: Lang): GridColumn<Row>[] => {
  const w = WORDS[lang];
  const [active, paused, retired] = w.statuses;
  const [fresh, regular] = w.kinds;
  return [
    { key: 'id', title: 'ID', width: 56, align: 'right', pinned: 'left' },
    { key: 'name', title: w.titles.name, width: 112, filterType: 'text', editable: true },
    { key: 'qty', title: w.titles.qty, width: 100, align: 'right', filterType: 'number', editable: true, editor: { type: 'number', min: 0, step: 10 }, valueFormatter: numberFormatter(), conditionalFormat: { dataBar: {} }, aggFunc: 'sum' },
    { key: 'kind', title: w.titles.kind, width: 80, filterType: 'set', conditionalFormat: { chips: { [fresh]: 'info', [regular]: 'neutral' } } },
    { key: 'price', title: w.titles.price, width: 96, align: 'right', filterType: 'number', valueFormatter: numberFormatter(), readOnly: true },
    { key: 'status', title: w.titles.status, width: 96, filterType: 'set', conditionalFormat: { chips: { [active]: 'good', [paused]: 'warning', [retired]: 'critical' } } },
    { key: 'category', title: w.titles.category, width: 110, filterType: 'set', editable: true, editor: { type: 'select', options: w.categories.map((v) => ({ label: v, value: v })) } },
    { key: 'active', title: w.titles.active, width: 70, align: 'center', editable: true, editor: { type: 'checkbox' } },
  ];
};

function PreviewGrid({ mode, density, lang }: { mode: Mode; density: GridDensity; lang: Lang }) {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const columns = useMemo(() => buildColumns(lang), [lang]);
  const [rows, setRows] = useState<Row[]>(() => buildRows(lang));
  const [selection, setSelection] = useState<RowSelectionModel>({ type: 'include', rowKeys: [3] });
  useEffect(() => {
    // 選択・アクティブセル・選んだ行の色が、触る前から見えるように。
    ref.current?.selectRange({ start: { row: 1, col: 1 }, end: { row: 3, col: 2 } });
  }, []);
  return (
    <SpreadsheetGrid<Row>
      ref={ref}
      rows={rows}
      columns={columns}
      localeText={lang === 'en' ? localeTextEn : undefined}
      rowKeyGetter={(r) => r.id}
      onRowsChange={setRows}
      height={360}
      density={density}
      theme={mode}
      enableRowSelection
      rowSelection={selection}
      onRowSelectionChange={setSelection}
      hoverHighlight="cross"
      totalRow
      find
      initialState={{ sort: [{ columnKey: 'qty', direction: 'desc' }] }}
    />
  );
}

function ColorInput({ label, hexLabel, value, onChange }: { label: string; hexLabel: string; value: string; onChange: (value: string) => void }) {
  // 16 進の欄は打ちかけを持ち、色として読めたときだけ反映する。
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }
  return (
    <span className="flex items-center gap-1.5">
      <input
        className="w-[5.5rem] rounded-md border border-fd-border bg-fd-background px-1.5 py-1 font-mono text-xs"
        value={draft}
        spellCheck={false}
        aria-label={hexLabel}
        onChange={(e) => {
          setDraft(e.target.value);
          const raw = e.target.value.trim().toLowerCase();
          const hex = raw.startsWith('#') ? raw : `#${raw}`;
          if (isHex(hex)) onChange(hex);
        }}
      />
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-9 cursor-pointer rounded border border-fd-border bg-transparent p-0.5"
      />
    </span>
  );
}

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

const ratioText = (ratio: number) => `${ratio.toFixed(ratio >= 10 ? 1 : 2)}:1`;

export function ThemeBuilder() {
  const lang = useLang();
  const t = (ja: string, en: string) => pick(lang, ja, en);
  const [state, setState] = useState<ThemeState>(() => decodeState(window.location.search) ?? PRESETS.default.state);
  const [overrideMode, setOverrideMode] = useState<Mode>(() => (Object.keys(state.overrides.light).length === 0 && Object.keys(state.overrides.dark).length > 0 ? 'dark' : 'light'));
  // 「詳しく」は、開いた URL に決めた色があれば開いておく(後は開閉を覚えるだけ)。
  const [detailsOpen, setDetailsOpen] = useState(() => Object.keys(state.overrides.light).length + Object.keys(state.overrides.dark).length > 0);
  const [copied, setCopied] = useState<'css' | 'url' | 'fail' | null>(null);
  const [shareUrl, setShareUrl] = useState('');

  const theme = useMemo(() => buildBrandTheme(state), [state]);
  const css = useMemo(
    () => buildCss(theme, { radius: state.radius, font: state.font }, { modes: MODES, brand: state.brand, url: shareUrl, en: lang === 'en' }),
    [theme, state.radius, state.font, state.brand, shareUrl, lang],
  );
  const jsx = t(
    '<SpreadsheetGrid theme="auto" … />  // OS の設定に合わせる。<html class="dark"> で切り替えるサイトは theme="class"',
    '<SpreadsheetGrid theme="auto" … />  // follows the OS setting. Use theme="class" on sites that switch with <html class="dark">',
  );
  const presetKey = (Object.keys(PRESETS) as PresetKey[]).find((key) => sameState(PRESETS[key].state, state)) ?? 'custom';
  const darkCell = theme.dark.tokens.find(([k]) => k === '--ssg-cell-bg')?.[1] ?? '#000000';

  // 状態を URL に載せる(共有用。履歴は増やさない)。書き出す CSS の先頭にも、開き直す URL として入れる。
  useEffect(() => {
    const query = encodeState(state);
    window.history.replaceState(null, '', `${window.location.pathname}?${query}`);
    setShareUrl(`${window.location.origin}${window.location.pathname}?${query}`);
  }, [state]);

  useEffect(() => {
    if (copied === null) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const set = <K extends keyof ThemeState>(key: K, value: ThemeState[K]) => setState((prev) => ({ ...prev, [key]: value }));
  const setOverride = (mode: Mode, key: OverrideKey, value: string | undefined) =>
    setState((prev) => {
      const next = { ...prev.overrides[mode] };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return { ...prev, overrides: { ...prev.overrides, [mode]: next } };
    });
  const tokenOf = (mode: Mode, token: string) => theme[mode].tokens.find(([k]) => k === token)?.[1] ?? '#000000';
  const strengthHint = STRENGTHS.find((s) => s.id === state.strength);

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8">
      <h1 className="text-2xl font-bold">{t('テーマビルダー', 'Theme builder')}</h1>
      <p className="mt-1 max-w-4xl text-sm text-fd-muted-foreground">
        {t(
          'ブランドカラーを 1 つ選ぶと、選択・アクティブセル・見出し・グレーの色味・データバーやチップまでがその色にそろい、ライトとダークを同時に作ります。読みにくい組み合わせは明るさだけを動かして直します。生成された CSS 変数を貼るだけで、自社の UI に色を合わせられます。状態は URL に載るので、そのまま共有できます。',
          'Pick one brand color and the selection, active cell, headers, the tint of the grays, data bars and chips all follow it, in light and dark at once. Hard-to-read pairs are fixed by moving only their lightness. Paste the generated CSS variables to match your own UI. The state lives in the URL, so you can share it as is.',
        )}
      </p>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 self-start rounded-xl border border-fd-border p-4 text-sm lg:sticky lg:top-20" aria-label={t('テーマの設定', 'Theme settings')}>
          <label className="flex items-center justify-between gap-2">
            <span>{t('見本', 'Preset')}</span>
            <select
              className="rounded-md border border-fd-border bg-fd-background px-2 py-1"
              value={presetKey}
              onChange={(e) => {
                const key = e.target.value as PresetKey;
                if (key in PRESETS) {
                  setState(PRESETS[key].state);
                }
              }}
            >
              {(Object.keys(PRESETS) as PresetKey[]).map((key) => (
                <option key={key} value={key}>
                  {t(PRESETS[key].label, PRESETS[key].labelEn)}
                </option>
              ))}
              {presetKey === 'custom' && <option value="custom">{t('カスタム', 'Custom')}</option>}
            </select>
          </label>

          <section className="flex flex-col gap-2 border-t border-fd-border pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">
                {t('ブランドカラー', 'Brand color')}
                <span className="ml-1 font-mono text-[11px] font-normal text-fd-muted-foreground">--ssg-accent</span>
              </span>
              <ColorInput label={t('ブランドカラー', 'Brand color')} hexLabel={t('ブランドカラー(16 進)', 'Brand color (hex)')} value={state.brand} onChange={(v) => set('brand', v)} />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('色の見本', 'Color swatches')}>
              {SWATCHES.map((s) => (
                <button
                  key={s.color}
                  type="button"
                  title={`${t(s.name, s.nameEn)} ${s.color}`}
                  aria-label={`${t(s.name, s.nameEn)} ${s.color}`}
                  aria-pressed={state.brand === s.color}
                  onClick={() => set('brand', s.color)}
                  className={`size-6 cursor-pointer rounded-md border border-black/10 ${state.brand === s.color ? 'outline-2 outline-offset-2 outline-fd-foreground' : ''}`}
                  style={{ background: s.color }}
                />
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-1.5 border-t border-fd-border pt-3">
            <label className="flex items-center justify-between gap-2" htmlFor="tb-tint">
              <span className="font-semibold">{t('グレーの色味', 'Gray tint')}</span>
              <span className="font-mono text-xs">{state.tint === 0 ? t('無彩色', 'neutral') : `${state.tint}%`}</span>
            </label>
            <input id="tb-tint" type="range" min={0} max={100} step={5} value={state.tint} onChange={(e) => set('tint', Number(e.target.value))} />
            <div className="flex justify-between text-[11px] text-fd-muted-foreground">
              <span>{t('無彩色', 'Neutral')}</span>
              <span>{t('ブランド寄り', 'Toward the brand')}</span>
            </div>
            <div className="mt-1.5 flex justify-between gap-2 text-[11px]" aria-hidden="true">
              <span className="font-medium">{t('表で使うグレー', 'Grid grays')}</span>
              <span className="text-fd-muted-foreground">{t('背景 → 罫線 → 文字', 'Background → lines → text')}</span>
            </div>
            <div className="flex overflow-hidden rounded-md border border-fd-border" aria-hidden="true">
              {grayRamp(state.brand, state.tint).map((c, i) => (
                <span key={i} className="h-4 flex-1" style={{ background: c }} />
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-1.5 border-t border-fd-border pt-3">
            <span className="font-semibold" id="tb-strength">
              {t('ブランドの出し方', 'How much brand color')}
            </span>
            <div className="flex rounded-lg border border-fd-border bg-fd-muted p-0.5" role="radiogroup" aria-labelledby="tb-strength">
              {STRENGTHS.map((s) => (
                <label
                  key={s.id}
                  className={`flex-1 cursor-pointer rounded-md px-2 py-1 text-center text-[13px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-fd-primary ${state.strength === s.id ? 'bg-fd-background font-semibold shadow-sm' : ''}`}
                >
                  <input type="radio" name="tb-strength" className="sr-only" checked={state.strength === s.id} onChange={() => set('strength', s.id)} />
                  {t(s.label, s.labelEn)}
                </label>
              ))}
            </div>
            {strengthHint && <p className="text-xs text-fd-muted-foreground">{t(strengthHint.hint, strengthHint.hintEn)}</p>}
          </section>

          <section className="flex flex-col gap-2 border-t border-fd-border pt-3">
            <label className="flex items-center justify-between gap-2">
              <span>
                {t('角丸', 'Radius')}
                <span className="ml-1 font-mono text-[11px] text-fd-muted-foreground">--ssg-radius</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-xs">{state.radius}px</span>
                <input type="range" min={0} max={16} step={1} value={state.radius} aria-label={t('角丸', 'Radius')} onChange={(e) => set('radius', Number(e.target.value))} />
              </span>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>
                {t('密度', 'Density')}
                <span className="ml-1 font-mono text-[11px] text-fd-muted-foreground">density</span>
              </span>
              <select className="rounded-md border border-fd-border bg-fd-background px-2 py-1" value={state.density} onChange={(e) => set('density', e.target.value as GridDensity)}>
                {DENSITIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span>
                {t('文字サイズ', 'Font size')}
                <span className="ml-1 font-mono text-[11px] text-fd-muted-foreground">font-size</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="font-mono text-xs">{state.font}px</span>
                <input type="range" min={11} max={16} step={0.5} value={state.font} aria-label={t('文字サイズ', 'Font size')} onChange={(e) => set('font', Number(e.target.value))} />
              </span>
            </label>
          </section>

          <details className="border-t border-fd-border pt-3" open={detailsOpen} onToggle={(e) => setDetailsOpen(e.currentTarget.open)}>
            <summary className="cursor-pointer font-semibold">{t('詳しく(色を 1 つずつ決める)', 'Details (set colors one by one)')}</summary>
            <div className="mt-2 flex rounded-lg border border-fd-border bg-fd-muted p-0.5" role="radiogroup" aria-label={t('どちらの色', 'Which mode')}>
              {MODES.map((mode) => (
                <label
                  key={mode}
                  className={`flex-1 cursor-pointer rounded-md px-2 py-1 text-center text-[13px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-fd-primary ${overrideMode === mode ? 'bg-fd-background font-semibold shadow-sm' : ''}`}
                >
                  <input type="radio" name="tb-override-mode" className="sr-only" checked={overrideMode === mode} onChange={() => setOverrideMode(mode)} />
                  {mode === 'light' ? t('ライト', 'Light') : t('ダーク', 'Dark')}
                </label>
              ))}
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              {OVERRIDE_FIELDS.map((field) => {
                const own = state.overrides[overrideMode][field.key];
                return (
                  <div key={`${overrideMode}-${field.key}`} className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      {t(field.label, field.labelEn)}
                      <span className="block font-mono text-[11px] text-fd-muted-foreground">
                        {field.token}
                        {own === undefined ? t('(自動)', ' (auto)') : null}
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      {own !== undefined && (
                        <button
                          type="button"
                          className="rounded border border-fd-border px-1.5 py-0.5 text-[11px] hover:bg-fd-accent"
                          aria-label={t(`${field.label}を自動に戻す`, `Reset ${field.labelEn.toLowerCase()} to auto`)}
                          onClick={() => setOverride(overrideMode, field.key, undefined)}
                        >
                          {t('自動', 'Auto')}
                        </button>
                      )}
                      <ColorInput
                        label={`${t(field.label, field.labelEn)}${overrideMode === 'light' ? t('(ライト)', ' (light)') : t('(ダーク)', ' (dark)')}`}
                        hexLabel={`${t(field.label, field.labelEn)}${overrideMode === 'light' ? t('(ライト・16 進)', ' (light, hex)') : t('(ダーク・16 進)', ' (dark, hex)')}`}
                        value={own ?? tokenOf(overrideMode, field.token)}
                        onChange={(v) => setOverride(overrideMode, field.key, v)}
                      />
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-fd-muted-foreground">
              {t('決めた色は自動の色より優先します。読みにくい組み合わせになったときは、ほかの色の明るさで合わせます。', 'Colors you set win over the automatic ones. If a pair gets hard to read, the other colors adjust their lightness.')}
            </p>
          </details>

          <button
            type="button"
            className="self-start rounded-md border border-fd-border px-3 py-1.5 text-xs hover:bg-fd-accent"
            onClick={() => {
              setState(PRESETS.default.state);
              setOverrideMode('light');
            }}
          >
            {t('既定に戻す', 'Reset')}
          </button>
        </aside>

        <div className="min-w-0">
          {/* 生成した CSS をそのまま流し込む(ポータルも含めて実物と同じ見え方) */}
          <style>{css}</style>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {MODES.map((mode) => (
              <figure
                key={mode}
                data-theme-builder-stage={mode}
                className={`m-0 min-w-0 rounded-2xl border p-3 ${mode === 'light' ? 'border-slate-200 bg-slate-100 text-slate-800' : 'border-neutral-800 bg-neutral-950 text-neutral-200'}`}
              >
                <figcaption className="mb-2.5 flex items-center justify-between gap-2 px-0.5 text-[13px] font-semibold">
                  {mode === 'light' ? t('ライト', 'Light') : t('ダーク', 'Dark')}
                  <span className="flex items-center gap-1.5 font-mono text-xs font-normal">
                    <span className="inline-block size-3.5 rounded" style={{ background: theme[mode].accent }} aria-hidden="true" />
                    {t('アクセント', 'accent')} {theme[mode].accent}
                  </span>
                </figcaption>
                <PreviewGrid key={`${mode}-${state.density}-${lang}`} mode={mode} density={state.density} lang={lang} />
              </figure>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="rounded-xl border border-fd-border p-3" aria-labelledby="tb-checks">
              <h2 id="tb-checks" className="mb-2 text-sm font-semibold">
                {t('読みやすさ(WCAG のコントラスト比)', 'Readability (WCAG contrast ratios)')}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-fd-border text-left text-xs text-fd-muted-foreground">
                      <th className="px-1.5 py-1 font-medium">{t('組み合わせ', 'Pair')}</th>
                      <th className="px-1.5 py-1 text-right font-medium">{t('基準', 'Minimum')}</th>
                      <th className="px-1.5 py-1 text-right font-medium">{t('ライト', 'Light')}</th>
                      <th className="px-1.5 py-1 text-right font-medium">{t('ダーク', 'Dark')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {theme.light.checks.map((check, i) => (
                      <tr key={check.id} className="border-b border-fd-border last:border-b-0">
                        <td className="px-1.5 py-1">{t(check.label, check.labelEn)}</td>
                        <td className="px-1.5 py-1 text-right text-fd-muted-foreground">{check.min}:1</td>
                        {MODES.map((mode) => {
                          const c = theme[mode].checks[i];
                          if (!c) return <td key={mode} />;
                          const ok = c.ratio >= c.min - 0.005;
                          return (
                            <td key={mode} className="whitespace-nowrap px-1.5 py-1 text-right tabular-nums">
                              <span
                                className={`inline-flex items-center gap-1.5 ${!ok ? 'font-semibold text-red-700 dark:text-red-400' : c.fixed ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}
                              >
                                <span className="rounded border border-black/10 px-1 text-[10px] font-bold" style={{ background: c.bg, color: c.fg }} aria-hidden="true">
                                  Aa
                                </span>
                                {ratioText(c.ratio)} {!ok ? '✕' : c.fixed ? t('直した', 'fixed') : '✓'}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="rounded-xl border border-fd-border p-3 text-[13px]" aria-labelledby="tb-notes" aria-live="polite">
              <h2 id="tb-notes" className="mb-2 text-sm font-semibold">
                {t('直したこと・気をつけること', 'What was fixed, what to watch')}
              </h2>
              {theme.notes.length === 0 && theme.warnings.length === 0 && (
                <p className="text-fd-muted-foreground">{t('ありません。どの組み合わせも基準を満たしています。', 'Nothing. Every pair meets its minimum.')}</p>
              )}
              {theme.notes.length > 0 && (
                <ul className="flex list-disc flex-col gap-1 pl-4">
                  {theme.notes.map((note, i) => (
                    <li key={i}>
                      <b>{note.mode === 'light' ? t('ライト', 'Light') : t('ダーク', 'Dark')}</b>
                      {t('の', ': ')}
                      {t(note.what, note.whatEn.toLowerCase())}
                      {t(': ', ' ')}
                      <code>{note.from}</code> → <code>{note.to}</code>
                    </li>
                  ))}
                </ul>
              )}
              {theme.warnings.map((w) => (
                <p key={w.id} className="mt-2 text-amber-700 dark:text-amber-400">
                  {t(w.text, w.textEn)}
                </p>
              ))}
              <p className="mt-2 text-xs text-fd-muted-foreground">
                {t(
                  `ダークのアクセントはブランドカラーを明るくした色です(${state.brand} → ${theme.dark.accent}、暗い面との比 ${ratioText(contrast(theme.dark.accent, darkCell))})。入力エラー・保存・差分などの意味の色はブランドに合わせず、ライブラリの既定のままです。`,
                  `The dark accent is a lighter version of the brand color (${state.brand} → ${theme.dark.accent}, ${ratioText(contrast(theme.dark.accent, darkCell))} against the dark surface). Meaningful colors such as input errors, saved marks and diffs keep the library defaults.`,
                )}
              </p>
            </section>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
            <textarea
              readOnly
              aria-label={t('生成された CSS', 'Generated CSS')}
              value={`${css}\n\n${jsx}`}
              rows={16}
              className="w-full resize-y rounded-lg border border-fd-border bg-fd-muted p-3 font-mono text-xs leading-relaxed"
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="flex flex-col gap-2">
              <button
                type="button"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
                onClick={async () => setCopied((await copyText(`${css}\n\n${jsx}`)) ? 'css' : 'fail')}
              >
                {t('CSS をコピー', 'Copy CSS')}
              </button>
              <button
                type="button"
                className="rounded-lg border border-fd-border px-4 py-2 text-sm hover:bg-fd-accent"
                onClick={async () => setCopied((await copyText(window.location.href)) ? 'url' : 'fail')}
              >
                {t('共有 URL をコピー', 'Copy share URL')}
              </button>
              <p className="min-h-5 text-xs text-fd-muted-foreground" aria-live="polite">
                {copied === 'css' && t('CSS をコピーしました', 'Copied the CSS')}
                {copied === 'url' && t('共有 URL をコピーしました', 'Copied the share URL')}
                {copied === 'fail' && t('コピーできませんでした。テキストを選択して Ctrl+C を使ってください', 'Could not copy. Select the text and press Ctrl+C')}
              </p>
            </div>
          </div>
          {lang === 'en' ? (
            <p className="mt-3 text-xs text-fd-muted-foreground">
              The CSS has a light block for the same selectors as the library itself (<code>.ssg-root</code> plus the popup roots) and a dark block for{' '}
              <code>theme=&quot;dark&quot;</code> / <code>&quot;auto&quot;</code> and for <code>theme=&quot;class&quot;</code> under <code>.dark</code> or{' '}
              <code>[data-theme=&quot;dark&quot;]</code>. To scope it to one grid, pass the same variables with <code>className</code>, <code>classNames.popover</code>{' '}
              and similar (
              <a className="underline" href={withLang(lang, '/docs/guides/theming')}>
                theming guide
              </a>
              ).
            </p>
          ) : (
            <p className="mt-3 text-xs text-fd-muted-foreground">
              CSS はライトの塊(ライブラリ本体と同じセレクタ = <code>.ssg-root</code> + ポータル root)と、ダークの塊(<code>theme=&quot;dark&quot;</code> / <code>&quot;auto&quot;</code> と、
              <code>theme=&quot;class&quot;</code> で祖先が <code>.dark</code> か <code>[data-theme=&quot;dark&quot;]</code> のとき)の 2 つです。グリッドごとに分けたいときは{' '}
              <code>className</code> と <code>classNames.popover</code> などで同じ変数を渡してください(<a className="underline" href="/docs/guides/theming">テーマのガイド</a>)。
            </p>
          )}
        </div>
      </div>
    </div>
  );
}