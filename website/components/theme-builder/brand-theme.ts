// テーマビルダー(2026-12-05 ブランドカラー起点): ブランドカラー 1 色から、グリッドのトークン(--ssg-*)をライトとダークの
//   両方で決める。考え方とプレビューは project-files の theme-builder-brand。
//   1. 基本の色(面 / 文字 / 罫線)をモードごとに作る。グレーはブランドの色相へ「グレーの色味」の分だけ寄せる。
//   2. アクセントはブランドカラー。ダークでは暗い面で見えるよう明るくする。
//   3. 基本の色からトークンを配分する(混ぜる割合は「ブランドの出し方」で変える)。
//   4. 足りないコントラストは、色相と彩度を保ったまま明るさだけ動かして直す(直したものは notes に残す)。
import { alpha, contrast, ensureContrast, hexToOklch, hueDistance, mix, oklchToHex } from './color';

export type Mode = 'light' | 'dark';
export type Strength = 'subtle' | 'standard' | 'bold';
export type OverrideKey = 'surface' | 'text' | 'header' | 'line' | 'divider';

export type BrandThemeInput = {
  brand: string;
  // グレーの色味(0 = 無彩色 〜 100 = ブランド寄り)。
  tint: number;
  strength: Strength;
  // 「詳しく」で決めた色(モードごと)。
  overrides: Record<Mode, Partial<Record<OverrideKey, string>>>;
};

export type FixNote = { mode: Mode; what: string; whatEn: string; from: string; to: string };
export type Check = { id: string; label: string; labelEn: string; fg: string; bg: string; min: number; ratio: number; fixed: boolean };
export type Warning = { id: 'danger' | 'success' | 'warning'; text: string; textEn: string };
export type ModeResult = { tokens: [string, string][]; checks: Check[]; accent: string };
export type BrandTheme = { light: ModeResult; dark: ModeResult; notes: FixNote[]; warnings: Warning[] };

type Base = {
  surface: string;
  surfaceMuted: string;
  popover: string;
  text: string;
  textMuted: string;
  textFaint: string;
  border: string;
  borderStrong: string;
};

// グレーの段(OKLCH の明るさ)。既定のトークン(slate / Mantine dark)に近い明るさを選んである。
const NEUTRAL_L: Record<Mode, Record<keyof Base, number>> = {
  light: { surface: 1, surfaceMuted: 0.978, popover: 1, text: 0.22, textMuted: 0.53, textFaint: 0.72, border: 0.948, borderStrong: 0.88 },
  dark: { surface: 0.218, surfaceMuted: 0.252, popover: 0.252, text: 0.86, textMuted: 0.68, textFaint: 0.48, border: 0.275, borderStrong: 0.345 },
};

const neutralBase = (mode: Mode, hue: number, chroma: number): Base => {
  const steps = NEUTRAL_L[mode];
  const n = (l: number) => {
    // 白に近い面は色味を弱める(真っ白に近い面がくすんで見えないように)。
    // ダークの面は色味が強く見えるので弱める。
    const c = chroma * (l > 0.96 ? 0.35 : 1) * (mode === 'dark' ? 0.6 : 1);
    return c < 1e-4 && l >= 1 ? '#ffffff' : oklchToHex({ l, c, h: hue });
  };
  return {
    surface: n(steps.surface),
    surfaceMuted: n(steps.surfaceMuted),
    popover: n(steps.popover),
    text: n(steps.text),
    textMuted: n(steps.textMuted),
    textFaint: n(steps.textFaint),
    border: n(steps.border),
    borderStrong: n(steps.borderStrong),
  };
};

// 「詳しく」で面か文字を決めたときは、残りのグレーを 2 色の間で決める。
const mixedBase = (surface: string, text: string, mode: Mode): Base => ({
  surface,
  surfaceMuted: mix(surface, text, mode === 'light' ? 0.028 : 0.05),
  popover: mode === 'light' ? surface : mix(surface, text, 0.05),
  text,
  textMuted: mix(text, surface, 0.38),
  textFaint: mix(text, surface, 0.6),
  border: mix(surface, text, mode === 'light' ? 0.07 : 0.09),
  borderStrong: mix(surface, text, mode === 'light' ? 0.17 : 0.2),
});

// 塗りの上の文字 / 印: 白で 4.5:1 に届けば白、届かなければ白と濃い色のうち比の高いほう。
const pickOn = (fill: string, dark: string): string => {
  const white = contrast('#ffffff', fill);
  if (white >= 4.5) return '#ffffff';
  return contrast(dark, fill) > white ? dark : '#ffffff';
};

// 既定の意味の色(style.css のライトの値)。ブランドカラーと近いときに知らせる。
const SEMANTIC = [
  { id: 'danger' as const, color: '#dc2626', text: '入力エラーの印・削除した行の赤', textEn: 'the red of input errors and removed rows' },
  { id: 'success' as const, color: '#16a34a', text: '保存済みの印・追加した行の緑', textEn: 'the green of saved marks and added rows' },
  { id: 'warning' as const, color: '#d97706', text: 'メモの印・変更した行の黄', textEn: 'the amber of cell notes and changed rows' },
];

// グレーの彩度(ブランドの色相へ寄せる量)。無彩色に近いブランドでは寄せない。
export const neutralChroma = (brand: string, tint: number): number => {
  const c = hexToOklch(brand).c;
  return c < 0.02 ? 0 : Math.min(c, 0.12) * 0.25 * (tint / 100);
};

const SELECTION_MIX: Record<Strength, Record<Mode, number>> = {
  subtle: { light: 0.12, dark: 0.22 },
  standard: { light: 0.15, dark: 0.26 },
  bold: { light: 0.2, dark: 0.32 },
};

export function buildBrandTheme(input: BrandThemeInput): BrandTheme {
  const notes: FixNote[] = [];
  const brand = hexToOklch(input.brand);

  const modeResult = (mode: Mode): ModeResult => {
    const dark = mode === 'dark';
    const ov = input.overrides[mode];
    // ── 1. 基本の色 ──
    const chroma = neutralChroma(input.brand, input.tint);
    const neutral = neutralBase(mode, brand.h, chroma);
    let base = ov.surface || ov.text ? mixedBase(ov.surface ?? neutral.surface, ov.text ?? neutral.text, mode) : neutral;
    if (ov.line) base = { ...base, border: ov.line };
    if (ov.divider) base = { ...base, borderStrong: ov.divider };

    const fx = (what: string, whatEn: string, color: string, bg: string, min: number): string => {
      const fixed = ensureContrast(color, bg, min);
      if (fixed !== color) notes.push({ mode, what, whatEn, from: color, to: fixed });
      return fixed;
    };

    // 基本の文字が面に対して足りないとき(「詳しく」で決めた色など)。
    const text = fx('文字', 'Text', base.text, base.surface, 4.5);
    const textMuted = fx('控えめな文字', 'Muted text', base.textMuted, base.surface, 4.5);
    const { surface, surfaceMuted, popover, textFaint, border, borderStrong } = base;

    // ── 2. アクセント ──
    let accent0 = input.brand;
    if (dark) {
      accent0 = oklchToHex({ l: Math.max(brand.l, 0.72), c: Math.min(brand.c, 0.17), h: brand.h });
    }
    const accent = fx('アクセント(アクティブセルの枠・チェックボックス)', 'Accent (active cell border, checkboxes)', accent0, surface, 3);
    const inkOnLight = oklchToHex({ l: 0.2, c: Math.min(brand.c, 0.04), h: brand.h });
    const accentContrast = pickOn(accent, inkOnLight);

    // ── 3. 配分 ──
    const s = input.strength;
    // 選択の色: 文字との比が 4.5:1 を切るほど濃くなるとき(明るいブランドのダークなど)は、混ぜる割合を下げる。
    let sel = SELECTION_MIX[s][mode];
    const firstSel = sel;
    while (sel > 0.04 && contrast(text, mix(surface, accent, sel)) < 4.5) sel -= 0.02;
    if (sel !== firstSel) notes.push({ mode, what: '選択の色', whatEn: 'Selection color', from: mix(surface, accent, firstSel), to: mix(surface, accent, sel) });
    const headerBg =
      ov.header ??
      (s === 'subtle' ? surfaceMuted : s === 'standard' ? mix(surfaceMuted, accent, dark ? 0.07 : 0.05) : mix(surface, accent, dark ? 0.2 : 0.12));
    const headerText =
      s === 'bold'
        ? fx('見出しの文字', 'Header text', mix(accent, text, dark ? 0.45 : 0.5), headerBg, 4.5)
        : fx('見出しの文字', 'Header text', mix(text, textMuted, 0.4), headerBg, 4.5);
    const bandBg = s === 'subtle' ? surfaceMuted : s === 'standard' ? headerBg : mix(surface, accent, dark ? 0.1 : 0.06);
    const selectBg = mix(surface, accent, sel);
    const panelAccentBg = mix(popover, accent, dark ? 0.2 : 0.1);
    const accentStrong = fx('強調の文字(パネルの選択中)', 'Emphasis text (selected panel items)', mix(accent, text, dark ? 0.2 : 0.3), panelAccentBg, 4.5);
    const readonlyBg = mix(surface, text, dark ? 0.03 : 0.025);
    const readonlyText = fx('読み取り専用の文字', 'Read-only text', textMuted, readonlyBg, 4.5);
    const glyph = fx('見出しのアイコン', 'Header icons', mix(textMuted, textFaint, dark ? 0.2 : 0.4), headerBg, 3);
    const checkboxBorder = fx('チェックボックスの枠', 'Checkbox border', mix(textMuted, textFaint, dark ? 0.6 : 0.45), surface, 3);
    const panelTextFaint = fx('パネルの補足の文字', 'Panel helper text', mix(textMuted, textFaint, 0.08), popover, 4.5);
    const cfInfoBg = mix(surface, accent, dark ? 0.22 : 0.14);
    const cfInfo = fx('チップの文字(info)', 'Chip text (info)', accentStrong, cfInfoBg, 4.5);
    const cfNeutralBg = mix(surface, text, dark ? 0.14 : 0.09);
    const cfNeutral = fx('チップの文字(neutral)', 'Chip text (neutral)', mix(text, textMuted, dark ? 0.3 : 0.55), cfNeutralBg, 4.5);
    const tooltipBg = dark ? mix(popover, text, 0.18) : mix(text, surface, 0.06);
    const tooltipText = dark ? mix(text, '#ffffff', 0.6) : surface;
    const selectedText = text;

    const tokens: [string, string][] = [
      ['--ssg-accent', accent],
      ['--ssg-accent-strong', accentStrong],
      ['--ssg-cell-bg', surface],
      ['--ssg-cell-text', text],
      ['--ssg-readonly-bg', readonlyBg],
      ['--ssg-readonly-text', readonlyText],
      ['--ssg-readonly-hover-bg', mix(surface, text, dark ? 0.06 : 0.05)],
      ['--ssg-row-hover-bg', mix(surface, text, dark ? 0.05 : 0.035)],
      ['--ssg-col-hover-bg', alpha(text, dark ? 0.045 : 0.035)],
      ['--ssg-select-bg', selectBg],
      ['--ssg-select-bg-hover', mix(surface, accent, sel + 0.08)],
      ['--ssg-row-selected-bg', mix(surface, accent, dark ? 0.14 : 0.07)],
      ['--ssg-selection-fill', alpha(accent, dark ? 0.14 : 0.08)],
      ['--ssg-header-bg', headerBg],
      ['--ssg-header-text', headerText],
      ['--ssg-header-hover-bg', mix(headerBg, text, dark ? 0.07 : 0.06)],
      ['--ssg-group-row-bg', bandBg],
      ['--ssg-group-row-hover-bg', mix(bandBg, text, 0.05)],
      ['--ssg-label-row-bg', s === 'subtle' ? surfaceMuted : mix(surface, accent, dark ? 0.12 : 0.08)],
      ['--ssg-label-row-text', text],
      ['--ssg-total-row-bg', bandBg],
      ['--ssg-pinned-row-bg', bandBg],
      ['--ssg-pinned-row-border', mix(borderStrong, textMuted, 0.5)],
      ['--ssg-line', border],
      ['--ssg-line-strong', mix(border, borderStrong, 0.5)],
      ['--ssg-divider', borderStrong],
      ['--ssg-pane-border', borderStrong],
      ['--ssg-drop-indicator', text],
      ['--ssg-glyph', glyph],
      ['--ssg-glyph-hover', mix(text, textMuted, 0.3)],
      ['--ssg-glyph-faint', textFaint],
      ['--ssg-icon-hover-bg', mix(headerBg, text, 0.1)],
      ['--ssg-icon-active-bg', mix(headerBg, accent, 0.14)],
      ['--ssg-icon-active-bg-hover', mix(headerBg, accent, 0.22)],
      ['--ssg-icon-active-border', mix(headerBg, accent, 0.35)],
      ['--ssg-checkbox-border', checkboxBorder],
      ['--ssg-checkbox-bg', surface],
      ['--ssg-checkbox-checked-mark', accentContrast],
      ['--ssg-panel-bg', popover],
      ['--ssg-panel-border', borderStrong],
      ['--ssg-panel-separator', border],
      ['--ssg-panel-text-strong', text],
      ['--ssg-panel-text', mix(text, textMuted, 0.25)],
      ['--ssg-panel-text-sub', mix(text, textMuted, 0.6)],
      ['--ssg-panel-text-muted', textMuted],
      ['--ssg-panel-text-faint', panelTextFaint],
      ['--ssg-panel-text-disabled', textFaint],
      ['--ssg-panel-hover-bg', mix(popover, text, 0.055)],
      ['--ssg-panel-hover-bg-subtle', mix(popover, text, 0.028)],
      ['--ssg-panel-accent', accent],
      ['--ssg-panel-accent-bg', panelAccentBg],
      ['--ssg-panel-accent-text', accentStrong],
      ['--ssg-panel-accent-contrast', accentContrast],
      ['--ssg-seg-track-bg', mix(popover, text, 0.05)],
      ['--ssg-seg-indicator-bg', dark ? mix(popover, text, 0.14) : surface],
      ['--ssg-tooltip-bg', tooltipBg],
      ['--ssg-tooltip-text', tooltipText],
      ['--ssg-ghost-bg', tooltipBg],
      ['--ssg-ghost-text', tooltipText],
      ['--ssg-pill-bg', alpha(tooltipBg, dark ? 0.95 : 0.85)],
      ['--ssg-pill-text', tooltipText],
      ['--ssg-range-decoration-contrast', accentContrast],
      ['--ssg-find-mark-current-bg', alpha(accent, dark ? 0.35 : 0.3)],
      ['--ssg-cf-bar', alpha(accent, dark ? 0.32 : 0.26)],
      ['--ssg-cf-seq-min', mix(surface, accent, dark ? 0.12 : 0.1)],
      ['--ssg-cf-seq-max', mix(surface, accent, 0.55)],
      ['--ssg-cf-div-mid', mix(surface, text, dark ? 0.1 : 0.06)],
      ['--ssg-cf-div-positive', accent],
      ['--ssg-cf-info', cfInfo],
      ['--ssg-cf-info-bg', cfInfoBg],
      ['--ssg-cf-neutral', cfNeutral],
      ['--ssg-cf-neutral-bg', cfNeutralBg],
      ['--ssg-skeleton-bar', mix(surface, text, 0.08)],
      ['--ssg-skeleton-bar-hi', mix(surface, text, 0.02)],
      ['--ssg-scrollhint-track-bg', surfaceMuted],
      ['--ssg-scrollhint-thumb', mix(borderStrong, textFaint, 0.35)],
      ['--ssg-scrollhint-thumb-active', mix(borderStrong, textMuted, 0.45)],
    ];

    const fixedNow = new Set(notes.filter((n) => n.mode === mode).map((n) => n.what));
    const check = (id: string, label: string, labelEn: string, fg: string, bg: string, min: number, noteKey?: string): Check => ({
      id,
      label,
      labelEn,
      fg,
      bg,
      min,
      ratio: contrast(fg, bg),
      fixed: noteKey !== undefined && fixedNow.has(noteKey),
    });
    const checks: Check[] = [
      check('text', '文字 / セルの背景', 'Text / cell background', text, surface, 4.5, '文字'),
      check('header', '見出しの文字 / 見出しの背景', 'Header text / header background', headerText, headerBg, 4.5, '見出しの文字'),
      check('selected', '選んだセルの文字 / 選択の色', 'Selected cell text / selection color', selectedText, selectBg, 4.5, '選択の色'),
      check('readonly', '読み取り専用の文字', 'Read-only text', readonlyText, readonlyBg, 4.5, '読み取り専用の文字'),
      check('accent', 'アクティブセルの枠 / セルの背景', 'Active cell border / cell background', accent, surface, 3, 'アクセント(アクティブセルの枠・チェックボックス)'),
      check('mark', 'チェックの印 / チェックの塗り', 'Check mark / checkbox fill', accentContrast, accent, 3),
      check('strong', 'パネルの選択中の文字', 'Selected panel item text', accentStrong, panelAccentBg, 4.5, '強調の文字(パネルの選択中)'),
      check('glyph', '見出しのアイコン', 'Header icons', glyph, headerBg, 3, '見出しのアイコン'),
      check('checkbox', 'チェックボックスの枠', 'Checkbox border', checkboxBorder, surface, 3, 'チェックボックスの枠'),
      check('faint', 'パネルの補足の文字', 'Panel helper text', panelTextFaint, popover, 4.5, 'パネルの補足の文字'),
      check('chip', 'チップの文字(info)', 'Chip text (info)', cfInfo, cfInfoBg, 4.5, 'チップの文字(info)'),
    ];
    return { tokens, checks, accent };
  };

  const light = modeResult('light');
  const dark = modeResult('dark');

  const warnings: Warning[] = [];
  if (brand.c >= 0.08) {
    for (const sem of SEMANTIC) {
      if (hueDistance(brand.h, hexToOklch(sem.color).h) < 18) {
        warnings.push({
          id: sem.id,
          text: `ブランドカラーが${sem.text}に近い色です。並べたときに見分けにくければ、意味の色のトークンも書き換えてください。`,
          textEn: `The brand color is close to ${sem.textEn}. If they are hard to tell apart, override those tokens too.`,
        });
      }
    }
  }
  return { light, dark, notes, warnings };
}

// ライブラリ本体のトークン定義と同じ要素(グリッドの root とポータルの root)。
export const ROOTS = ['.ssg-root', '.ssg-popover', '.ssg-menu-panel', '.ssg-filter-popover', '.ssg-select-editor-popover', '[data-grid-drag-ghost]', '.ssg-tooltip', '.ssg-ask'];
const IS = `:is(${ROOTS.join(', ')})`;
export const DARK_SELECTOR = `${IS}.ssg-theme-dark,\n.dark ${IS}.ssg-theme-class,\n[data-theme='dark'] ${IS}.ssg-theme-class`;

export type CssLook = { radius: number; font: number };

export const buildCss = (theme: BrandTheme, look: CssLook, opts: { modes: Mode[]; brand: string; url: string; en?: boolean }): string => {
  const block = (tokens: [string, string][]) => tokens.map(([k, v]) => `  ${k}: ${v};`).join('\n');
  const head = opts.en
    ? `/* SpreadsheetGrid theme (made with the theme builder. Brand color ${opts.brand})\n   Reopen: ${opts.url} */`
    : `/* SpreadsheetGrid のテーマ(テーマビルダーで生成。ブランドカラー ${opts.brand})\n   開き直す: ${opts.url} */`;
  const parts = [head];
  if (opts.modes.length === 2) {
    parts.push(`${ROOTS.join(',\n')} {\n  --ssg-radius: ${look.radius}px;\n${block(theme.light.tokens)}\n}`);
    parts.push(`${opts.en ? '/* Dark (theme="dark" / "auto" / "class") */' : '/* ダーク(theme="dark" / "auto" / "class")*/'}\n${DARK_SELECTOR} {\n${block(theme.dark.tokens)}\n}`);
  } else {
    const mode = opts.modes[0] ?? 'light';
    parts.push(`${ROOTS.join(',\n')} {\n  --ssg-radius: ${look.radius}px;\n${block(theme[mode].tokens)}\n}`);
  }
  parts.push(`.ssg-root {\n  font-size: ${look.font}px;\n}`);
  return parts.join('\n');
};

// 「グレーの色味」のつまみの下に出す、ライトのグレーの段(見本)。
export const grayRamp = (brand: string, tint: number): string[] => {
  const h = hexToOklch(brand).h;
  const c = neutralChroma(brand, tint);
  return [0.98, 0.94, 0.88, 0.72, 0.53, 0.22].map((l) => oklchToHex({ l, c: c * (l > 0.96 ? 0.35 : 1), h }));
};
