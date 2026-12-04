const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'shots');
async function open(url, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport ?? { width: 1400, height: 820 }, deviceScaleFactor: opts.dsf ?? 1, ...(opts.context ?? {}) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(SHOTS, name + '.png'), ...opts });
async function cellLocator(page, rowKey, colKey) {
  return page.locator(`[data-row-key="${rowKey}"] [data-col-key="${colKey}"]`).first();
}
module.exports = { open, shot, SHOTS, cellLocator };
async function openMenu(page, title) {
  const key = await page.evaluate((t) => [...document.querySelectorAll('[role=columnheader]')].find((h) => h.querySelector('.ssg-header-label')?.textContent === t)?.getAttribute('data-ssg-col-key'), title);
  await page.locator(`[role=columnheader][data-ssg-col-key="${key}"]`).first().hover();
  await page.locator(`[aria-label="${title} の列メニュー"]`).click();
  await page.waitForTimeout(150);
}
async function sortBy(page, title, dir = 'asc') {
  await openMenu(page, title);
  await page.getByRole('menuitemradio', { name: dir === 'asc' ? '昇順で並び替え' : '降順で並び替え' }).click();
  await page.waitForTimeout(200);
}
async function setFilterOnly(page, title, labels) {
  await openMenu(page, title);
  await page.getByRole('menuitem', { name: 'フィルター…' }).click();
  await page.waitForTimeout(600);
  await page.locator('label', { hasText: '（すべて選択）' }).click();
  for (const l of labels) await page.locator('label', { hasText: new RegExp(`^\\s*${l}\\s*$`) }).first().click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '閉じる' }).last().click();
  await page.waitForTimeout(300);
}
async function openReplace(page, query, replacement, startCell = '[data-row-key="1"] [data-ssg-col-key="name"]') {
  await page.locator(startCell).first().click();
  await page.keyboard.press('Control+h');
  const search = page.locator('.ssg-find-bar input[aria-label="検索文字列"]');
  await search.fill('');
  await search.click();
  await page.keyboard.type(query);
  await page.waitForFunction(() => !/検索中/.test(document.querySelector('.ssg-find-bar-count')?.textContent ?? '検索中'), null, { timeout: 30000 }).catch(() => {});
  const rep = page.locator('.ssg-find-bar input[aria-label="置換後の文字"]');
  await rep.click();
  await rep.fill('');
  await page.keyboard.type(replacement);
}
async function clickReplaceAll(page) {
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__raT0 = performance.now(); });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  await page.waitForFunction(() => { const m = document.querySelector('.ssg-find-bar-message')?.textContent ?? ''; return m && !/置換中/.test(m); }, null, { timeout: 60000 });
  return page.evaluate(() => ({ ms: Math.round(performance.now() - window.__raT0), msg: document.querySelector('.ssg-find-bar-message')?.textContent, count: document.querySelector('.ssg-find-bar-count')?.textContent }));
}
const diffRows = (page) => page.evaluate(() => {
  const init = window.__rc3.initial; const byId = new Map(init.map((r) => [r.id, r])); const rows = window.__rc3.rows();
  const out = []; let n = 0;
  for (const b of rows) { const a = byId.get(b.id); if (a === b) continue; for (const k of Object.keys(a)) if (a[k] !== b[k]) { n++; if (out.length < 2000) out.push({ id: a.id, k, from: a[k], to: b[k], cat: a.category, row: b }); } }
  return { n, cells: out };
});
module.exports.openMenu = openMenu; module.exports.sortBy = sortBy; module.exports.setFilterOnly = setFilterOnly; module.exports.openReplace = openReplace; module.exports.clickReplaceAll = clickReplaceAll; module.exports.diffRows = diffRows;
async function selectRowsByHeader(page, fromKey, toViewIndex) {
  // 行番号を押して、スクロールしてから Shift+行番号
  await page.locator(`[data-row-key="${fromKey}"] [role=rowheader], [data-row-key="${fromKey}"] .ssg-row-header-cell`).first().click();
  await page.evaluate((i) => window.__rc3.handle().scrollToRow(i, { align: 'center' }), toViewIndex);
  await page.waitForTimeout(400);
  const key = await page.evaluate((i) => document.querySelector(`[data-row-index="${i}"]`)?.getAttribute('data-row-key'), toViewIndex);
  await page.keyboard.down('Shift');
  await page.locator(`[data-row-key="${key}"] [role=rowheader], [data-row-key="${key}"] .ssg-row-header-cell`).first().click();
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
}
async function readClipboard(page) {
  return page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const out = {};
    for (const item of items) for (const type of item.types) out[type] = await (await item.getType(type)).text();
    return out;
  });
}
async function clearClipboard(page) { await page.evaluate(() => navigator.clipboard.writeText('__empty__')); }
module.exports.selectRowsByHeader = selectRowsByHeader; module.exports.readClipboard = readClipboard; module.exports.clearClipboard = clearClipboard;
