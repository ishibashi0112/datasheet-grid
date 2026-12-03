const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5661/';
const SHOTS = __dirname + '/../shots/';
async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1500, height: 900 }, deviceScaleFactor: opts.dsf || 1, colorScheme: opts.colorScheme || 'light' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { const t = m.text(); if (/\[vite\]|React DevTools/.test(t)) return; logs.push(`[${m.type()}] ${t}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL + (opts.query || ''));
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(600);
  return { browser, context, page, logs };
}
const cellSel = (rk, ck) => `[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`;
async function clickCell(page, rk, ck, opts) { await page.locator(cellSel(rk, ck)).first().click(opts); }
async function rows(page) { return page.evaluate(() => window.__rc1Rows); }
async function changes(page) { return page.evaluate(() => { const g = window.__rc1.grid(); const c = g.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map(r => ({ k: r.rowKey, cols: r.columnKeys, row: r.row, original: r.original })) }; }); }
async function shot(page, name, opts = {}) { await page.screenshot({ path: SHOTS + name + '.png', ...opts }); return SHOTS + name + '.png'; }
async function readClip(page) {
  return page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const out = {};
    for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text();
    return out;
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = { open, cellSel, clickCell, rows, changes, shot, readClip, sleep, URL, SHOTS };
module.exports.diff = (a, b) => { const d = []; const m = new Map(b.map(r => [r.id, r])); for (const x of a) { const y = m.get(x.id); for (const k of Object.keys(x)) if (x[k] !== y[k]) d.push(`${x.id}.${k}: ${JSON.stringify(x[k])} → ${JSON.stringify(y[k])}`); } return d; };
module.exports.findState = (page) => page.evaluate(() => ({ q: document.querySelector('input[aria-label="検索文字列"]')?.value, rep: document.querySelector('input[aria-label="置換後の文字"]')?.value, count: document.querySelector('.ssg-find-bar-count')?.textContent, msg: document.querySelector('.ssg-find-bar-message')?.textContent, focus: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.slice(0, 20), act: (() => { const a = document.querySelector('.ssg-body-cell[aria-selected="true"]'); return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null; })() }));
module.exports.openReplace = async (page, q, r) => {
  await page.keyboard.press('Control+h');
  const qi = page.locator('input[aria-label="検索文字列"]');
  await qi.fill(''); await qi.click(); await page.keyboard.type(q);
  const ri = page.locator('input[aria-label="置換後の文字"]');
  await ri.click(); await ri.fill(''); await page.keyboard.type(r);
  await page.waitForTimeout(500);
};
module.exports.replaceAllBtn = async (page) => {
  await page.locator('.ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
  await page.waitForFunction(() => !document.querySelector('.ssg-find-bar-text-btn[disabled]') || /置換|飛ばし|ありません/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 20000 });
  await page.waitForTimeout(400);
};
