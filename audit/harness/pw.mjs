// Playwright ランナー共通部。
import playwright from 'playwright-core';

import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// スクリーンショット等の出力先(audit/harness/.out/。.gitignore 済み)。
export const OUT = fileURLToPath(new URL('./.out/', import.meta.url));
mkdirSync(OUT, { recursive: true });

// 追加(Solid 版 段階 3-2): SSG_AUDIT_FRAMEWORK=solid で Solid 版のハーネス(solid/。`pnpm run audit:dev:solid` = port 5179)を
//   叩く。同じテストを回す(段階 3-3 から、Solid 版もポップアップの部品を後から読むので t-lazy も回す)。
export const FRAMEWORK = process.env.SSG_AUDIT_FRAMEWORK ?? 'react';
if (FRAMEWORK !== 'react' && FRAMEWORK !== 'solid') throw new Error(`SSG_AUDIT_FRAMEWORK=${FRAMEWORK} は未対応です`);
//   SSG_AUDIT_SOLID_TRACKS=1 は Solid の開発用の計測(Performance パネルのトラック)を入れたサーバー(port 5180)を叩く
//   (t-solid-diagnostics.mjs 用。README の「Solid 版で回す」)。
export const SOLID_TRACKS = FRAMEWORK === 'solid' && process.env.SSG_AUDIT_SOLID_TRACKS === '1';
export const BASE =
  process.env.HARNESS_BASE ??
  (FRAMEWORK === 'solid' ? (SOLID_TRACKS ? 'http://127.0.0.1:5180/' : 'http://127.0.0.1:5179/') : 'http://127.0.0.1:5177/');
// Chromium の実行ファイル: SSG_AUDIT_CHROME → Claude Code クラウド環境の既知パス → playwright-core の既定解決。
//   クラウド環境の Chromium は版の付いたディレクトリが入れ替わるため、版なしのシンボリックリンクを先に見る
//   (2026-10-24 に chromium-1194 が chromium-1243 へ替わり、版付きのパスだけでは起動できなくなった)。
const KNOWN_CHROMES = ['/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'];
export const CHROME = process.env.SSG_AUDIT_CHROME ?? KNOWN_CHROMES.find((path) => existsSync(path));

// 追加(ブラウザ対応の確認 2026-10-28): SSG_AUDIT_BROWSER でブラウザを切り替える。
//   chromium(既定)/ firefox / webkit = Playwright の各ブラウザ(firefox / webkit は `npx playwright install firefox webkit`
//     済みが前提。Mac など配布元へ届く環境向け)。
//   firefox-bidi = 普通の Firefox を WebDriver BiDi で動かす(Playwright の実験的な機能。SSG_AUDIT_FIREFOX に実行ファイル)。
//   webkitgtk / geckodriver = W3C WebDriver で動かす(wd.mjs)。Linux の OS パッケージの WebKitGTK(apt の webkit2gtk-driver)
//     や Firefox + geckodriver。webkitgtk は X が要るので xvfb-run -a で包む。
//   ブラウザによって使えない機能(CDP / ネットワークの横取り / 時計 / メディアの模擬)は SUPPORTS を見て飛ばし、SKIP と出す。
export const BROWSER = process.env.SSG_AUDIT_BROWSER ?? 'chromium';
const { chromium, firefox, webkit } = playwright;
// _bidiFirefox は ESM の名前付きエクスポートに無いので default 側から取る。
const PLAYWRIGHT_BROWSERS = { chromium, firefox, webkit, 'firefox-bidi': playwright._bidiFirefox };
const WEBDRIVER_BROWSERS = ['webkitgtk', 'geckodriver'];
const viaPlaywright = Object.hasOwn(PLAYWRIGHT_BROWSERS, BROWSER);
if (!viaPlaywright && !WEBDRIVER_BROWSERS.includes(BROWSER)) throw new Error(`SSG_AUDIT_BROWSER=${BROWSER} は未対応です`);
const viaBidi = BROWSER === 'firefox-bidi';
export const SUPPORTS = {
  cdp: BROWSER === 'chromium',
  network: viaPlaywright && !viaBidi, // page.route / page.on('request')
  clock: viaPlaywright && !viaBidi,
  emulateMedia: viaPlaywright && !viaBidi,
  // テストから OS のクリップボードへ書いて、実際の Ctrl+V で貼らせられるか(権限を渡せるのは Chromium だけ)。
  clipboardSeed: BROWSER === 'chromium',
};
let announced = false;

// beforeGoto(page): ページを開く前に呼ぶ(page.clock.install で時計を差し替える等。監査 L-15 の確認で使う)。
// 追加(1.14.0): args はブラウザの起動の引数(Playwright のときだけ。t-agent-tools の本物の WebMCP = --enable-features=WebMCP)。
export async function open(scenario, { query = '', viewport = { width: 1400, height: 800 }, headless = true, beforeGoto, args } = {}) {
  let page;
  let closeBrowser;
  let version;
  if (viaPlaywright) {
    const executablePath = BROWSER === 'chromium' ? CHROME : viaBidi ? process.env.SSG_AUDIT_FIREFOX : undefined;
    const browser = await PLAYWRIGHT_BROWSERS[BROWSER].launch({ ...(executablePath ? { executablePath } : {}), ...(args ? { args } : {}), headless });
    // クリップボードの権限は Chromium だけが持つ(Firefox / WebKit は名前を知らず例外になる)。
    const context = await browser.newContext({ viewport, ...(BROWSER === 'chromium' ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
    // Playwright は window の error のうち例外でないもの(ResizeObserver のループの通知など)を pageerror にも console にも
    //   出さない。WebDriver(wd.mjs)は拾うので、揃えるため console.error へ流す(ページ側の console の包みより先に
    //   元の console.error を取っておき、window.__errors には二重に入れない)。
    await context.addInitScript(() => {
      const report = console.error.bind(console);
      window.addEventListener('error', (e) => { if (!(e.error instanceof Error)) report(`[window.error] ${e.message}`); });
    });
    // Firefox / WebKit はテストからクリップボードを読めない(または確認を出して待つ)ので wd.mjs と同じ代役を入れる
    //   (2026-10-28 時点で Playwright の firefox / webkit は配布元へ届かず未検証。firefox-bidi では動く)。
    if (BROWSER !== 'chromium') {
      const { CLIPBOARD_SHIM } = await import('./wd.mjs');
      await context.addInitScript({ content: CLIPBOARD_SHIM });
    }
    page = await context.newPage();
    version = `${BROWSER} ${browser.version()}`;
    closeBrowser = () => browser.close();
  } else {
    const { launchWebDriver } = await import('./wd.mjs');
    const launched = await launchWebDriver(BROWSER, { viewport });
    page = launched.page;
    version = `${BROWSER} (${launched.version})`;
    closeBrowser = launched.close;
  }
  if (!announced) {
    announced = true;
    console.log(`BROWSER ${version}${FRAMEWORK === 'react' ? '' : ` / FRAMEWORK ${FRAMEWORK}`}`);
  }
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push('[pageerror] ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') pageErrors.push(`[console.${m.type()}] ${m.text()}`);
  });
  if (beforeGoto) await beforeGoto(page);
  await page.goto(`${BASE}?s=${scenario}${query ? '&' + query : ''}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.waitForSelector('.ssg-root', { timeout: 30000 });
  await page.waitForTimeout(150);
  return { page, pageErrors, close: closeBrowser };
}

export const results = [];
export function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`${mark} ${name}${detail !== undefined ? ' :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
}
// 判断待ち(監査所見のうち挙動変更を伴うため未修正のもの)の追試。FAIL には数えず PENDING として記録する。
export const pendings = [];
export function pending(name, ok, detail) {
  pendings.push({ name, ok: !!ok, detail });
  console.log(`PENDING(判断待ち・${ok ? '解消済み' : '未解消'}) ${name}${detail !== undefined ? ' :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
}
// このブラウザでは確かめられない(SUPPORTS が false の機能を使う)確認。FAIL には数えず SKIP として記録する。
export const skips = [];
export function skip(name, reason) {
  skips.push({ name, reason });
  console.log(`SKIP ${name} :: ${reason}(${BROWSER})`);
}
export function summary() {
  const fails = results.filter((r) => !r.ok);
  console.log(`\n== ${results.length - fails.length}/${results.length} passed; ${fails.length} failed; ${pendings.length} pending(判断待ち: 未解消 ${pendings.filter((p) => !p.ok).length})${skips.length ? `; ${skips.length} skipped` : ''} ==`);
  for (const f of fails) console.log('  FAIL', f.name, f.detail !== undefined ? JSON.stringify(f.detail) : '');
}

// テスト自身が意図して出させた警告(expected の部分文字列に一致する console.warning)を除いた pageErrors。
export function unexpectedPageErrors(pageErrors, expected = []) {
  return pageErrors.filter((e) => !(e.startsWith('[console.warning]') && expected.some((x) => e.includes(x))));
}

// グリッド操作ヘルパ。
export async function errorsOf(page) {
  return page.evaluate(() => window.__errors.splice(0));
}
export async function events(page, type) {
  return page.evaluate((t) => window.__events.filter((e) => !t || e.type === t), type);
}
export async function clearEvents(page) {
  return page.evaluate(() => void (window.__events.length = 0));
}
export function cell(page, rowIndex, colKey) {
  return page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${colKey}"]`).first();
}
export async function cellText(page, rowIndex, colKey) {
  return (await cell(page, rowIndex, colKey).textContent())?.trim();
}
export function header(page, colKey) {
  return page.locator(`.ssg-header-cell[data-ssg-col-key="${colKey}"]`).first();
}
export async function renderedRowIndexes(page) {
  return page.evaluate(() => {
    const set = new Set();
    document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-index]').forEach((el) => set.add(Number(el.getAttribute('data-row-index'))));
    return [...set].sort((a, b) => a - b);
  });
}
export async function scrollContainer(page) {
  return page.locator('.ssg-scroll-container').first();
}
export async function scrollTo(page, top, left) {
  await page.evaluate(
    ({ top, left }) => {
      const sc = document.querySelector('.ssg-scroll-container');
      if (top !== undefined) sc.scrollTop = top;
      if (left !== undefined) sc.scrollLeft = left;
    },
    { top, left },
  );
  await page.waitForTimeout(80);
}
export async function focusGrid(page) {
  await page.locator('.ssg-shell').first().focus();
}
export async function waitIdle(page, ms = 120) {
  await page.waitForTimeout(ms);
}
// 列フィルター / グローバルフィルターの評価は低優先度の遅延レンダー(useDeferredValue)で反映されるため、applyState 等で
//   フィルターを変えた直後は、ソートだけ新しくフィルターは古い表示が続く(本番ビルドで約 0.1 秒、dev ビルドで 0.1〜0.3 秒、
//   CPU が混んでいるとさらに長い)。固定時間の waitIdle だと反映前の行を見て FAIL することがあるため、表示行数が n に
//   なるまで待つ(timeout で抜けたら後続の check がその値で FAIL する)。
export async function waitForViewRows(page, n, timeout = 5000) {
  await page
    .waitForFunction((count) => window.__grid.getExportData({ scope: 'view' }).rows.length === count, n, { timeout })
    .catch(() => {});
}
// 貼り付けイベントを合成(Playwright の keyboard では clipboardData を注入できないため)。
//   Firefox は ClipboardEvent の初期化で渡した DataTransfer を中身の無い別物に差し替えるので、自分の dt を被せる
//   (copyText と t-ssrm も同じ)。
export async function pasteText(page, text) {
  await page.evaluate((t) => {
    const dt = new DataTransfer();
    dt.setData('text/plain', t);
    const target = document.activeElement ?? document.querySelector('.ssg-shell');
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    if (ev.clipboardData !== dt) Object.defineProperty(ev, 'clipboardData', { value: dt });
    target.dispatchEvent(ev);
  }, text);
  await waitIdle(page);
}
export async function copyText(page) {
  return page.evaluate(() => {
    const dt = new DataTransfer();
    const target = document.activeElement ?? document.querySelector('.ssg-shell');
    const ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
    if (ev.clipboardData !== dt) Object.defineProperty(ev, 'clipboardData', { value: dt });
    target.dispatchEvent(ev);
    return dt.getData('text/plain');
  });
}
export async function state(page) {
  return page.evaluate(() => window.__grid?.getState());
}
export async function rows(page) {
  return page.evaluate(() => window.__rows());
}