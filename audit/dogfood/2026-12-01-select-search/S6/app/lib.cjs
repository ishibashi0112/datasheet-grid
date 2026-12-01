const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'shots');
async function open(url = 'http://localhost:5616/', opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport ?? { width: 1400, height: 860 }, deviceScaleFactor: 1, ...opts.context });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() !== 'debug') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}
async function shot(page, name) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p });
  return p;
}
// 表示名でセルを探す: 列の key と行の表示位置
async function cellLocator(page, rowKey, colKey) {
  return page.locator(`.ssg-body-row[data-pane=center][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
}
module.exports = { open, shot, cellLocator, SHOTS };
async function ime(page, reading, text) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: reading, selectionStart: reading.length, selectionEnd: reading.length });
  await page.waitForTimeout(60);
  await cdp.send('Input.insertText', { text });
  await page.waitForTimeout(60);
  await cdp.detach();
}
async function rowOf(page, id) { return page.evaluate((id) => window.__rows.find(r => r.id === id), id); }
async function editorState(page) {
  return page.evaluate(() => {
    const input = document.querySelector('.ssg-cell-editor-input');
    const lb = document.querySelector('[role=listbox]');
    const hl = lb?.querySelector('[aria-selected=true]');
    const st = document.querySelector('.ssg-select-editor-popover [role=status], .ssg-select-editor-popover [role=alert]');
    return { open: !!input, value: input?.value, expanded: input?.getAttribute('aria-expanded'), ad: input?.getAttribute('aria-activedescendant'), highlighted: hl?.textContent ?? null, setsize: hl?.getAttribute('aria-setsize') ?? lb?.querySelector('[role=option]')?.getAttribute('aria-setsize'), status: st?.textContent ?? null, popover: !!document.querySelector('.ssg-select-editor-popover') };
  });
}
module.exports.ime = ime; module.exports.rowOf = rowOf; module.exports.editorState = editorState;
