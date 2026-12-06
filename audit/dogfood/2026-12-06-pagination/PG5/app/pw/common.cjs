const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
async function open(url, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.dsf || 1,
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  await page.goto(url);
  return { browser, context, page, logs };
}
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(SHOTS, name), ...opts });
// 見えている行(左と中央のペインをまとめて、画面の上から順に)
async function visibleRows(page, opts = {}) {
  return page.evaluate((opts) => {
    const map = new Map();
    const viewport = document.querySelector('.ssg-root')?.getBoundingClientRect();
    for (const r of document.querySelectorAll('[role="row"][data-row-key]')) {
      const key = r.getAttribute('data-row-key');
      const rect = r.getBoundingClientRect();
      const e = map.get(key) || { key, ariaRowIndex: Number(r.getAttribute('aria-rowindex')), dataRowIndex: r.getAttribute('data-row-index'), top: rect.top, header: null, cells: {}, unsaved: [], selected: [], rowClass: '' };
      const rh = r.querySelector('[role="rowheader"]');
      if (rh) { e.header = rh.textContent.trim(); e.headerClass = rh.className; }
      for (const c of r.querySelectorAll('[data-ssg-col-key]')) {
        const k = c.getAttribute('data-ssg-col-key');
        e.cells[k] = c.textContent.trim();
        if (c.className.includes('unsaved')) e.unsaved.push(k);
        if (c.getAttribute('aria-selected') === 'true') e.selected.push(k);
      }
      e.rowClass += ' ' + r.className;
      e.visible = rect.bottom > 0 && rect.top < window.innerHeight;
      map.set(key, e);
    }
    return [...map.values()].sort((a, b) => a.top - b.top);
  }, opts);
}
async function pageInfo(page) {
  return page.evaluate(() => window.__pg5.grid()?.getPageInfo());
}
module.exports = { open, shot, visibleRows, pageInfo, SHOTS };
// 描かれている行が、行番号・getRowKey・今の rows の中身と合っているか
async function verifyRendered(page) {
  const rows = await visibleRows(page);
  return page.evaluate((rendered) => {
    const g = window.__pg5.grid();
    const info = g.getPageInfo();
    const byId = new Map(window.__pg5.rows().map((r) => [String(r.id), r]));
    const problems = [];
    for (const r of rendered) {
      const n = Number(r.header);
      if (!Number.isFinite(n) || r.header === '') continue;
      const keyAt = g.getRowKey(n - 1);
      if (String(keyAt) !== r.key) problems.push(`行番号 ${n} の行キーは ${r.key}、getRowKey(${n - 1}) は ${keyAt}`);
      if (r.ariaRowIndex !== n + 1) problems.push(`行番号 ${n} の aria-rowindex は ${r.ariaRowIndex}`);
      if (info && (n - 1 < info.firstRow || n - 1 >= info.firstRow + info.pageSize)) problems.push(`行番号 ${n} はページの外 firstRow=${info.firstRow}`);
      const data = byId.get(r.key);
      if (!data) { problems.push(`行キー ${r.key} が rows に無い`); continue; }
      for (const k of ['code', 'customer', 'memo', 'shop']) {
        if (r.cells[k] !== undefined && r.cells[k] !== String(data[k] ?? '')) problems.push(`行 ${n}(${r.key}) の ${k} は「${r.cells[k]}」、rows では「${data[k]}」`);
      }
    }
    return { info, count: rendered.length, first: rendered[0]?.header, last: rendered[rendered.length - 1]?.header, problems };
  }, rows);
}
async function clickCell(page, rowKey, colKey) {
  const cell = page.locator(`[role="row"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  await cell.scrollIntoViewIfNeeded();
  const box = await cell.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
async function cellAtHeader(page, n, colKey) {
  return page.evaluate(({ n, colKey }) => {
    for (const r of document.querySelectorAll('[role="row"][data-row-key]')) {
      const rh = r.querySelector('[role="rowheader"]');
      if (rh && rh.textContent.trim() === String(n)) {
        const key = r.getAttribute('data-row-key');
        const c = document.querySelector(`[role="row"][data-row-key="${key}"] [data-ssg-col-key="${colKey}"]`);
        if (!c) return null;
        const b = c.getBoundingClientRect();
        const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
        const header = document.querySelector('.ssg-scroll-container [role="columnheader"]')?.getBoundingClientRect();
        const top = header ? header.bottom : sc.top;
        const cy = b.y + b.height / 2;
        if (cy < top || cy > sc.bottom - 4) continue;
        return { key, x: b.x + b.width / 2, y: cy, text: c.textContent.trim(), cls: c.className };
      }
    }
    return null;
  }, { n, colKey });
}
async function pagerClick(page, label) {
  await page.locator(`.ssg-pager button[aria-label="${label}"]`).first().click();
}
module.exports.verifyRendered = verifyRendered;
module.exports.clickCell = clickCell;
module.exports.cellAtHeader = cellAtHeader;
module.exports.pagerClick = pagerClick;
async function wheelBody(page, times, dy = 400) {
  const box = await page.locator('.ssg-root').boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
  for (let i = 0; i < times; i++) { await page.mouse.wheel(0, dy); await page.waitForTimeout(40); }
  await page.waitForTimeout(250);
}
module.exports.wheelBody = wheelBody;

async function firstVisibleHeader(page) {
  return page.evaluate(() => {
    const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
    const header = document.querySelector('.ssg-scroll-container [role="columnheader"]')?.getBoundingClientRect();
    const top = header ? header.bottom : sc.top;
    let best = null;
    for (const rh of document.querySelectorAll('[role="row"][data-row-key] [role="rowheader"]')) {
      const b = rh.getBoundingClientRect();
      if (b.y + b.height / 2 < top) continue;
      const n = Number(rh.textContent.trim());
      if (best === null || n < best) best = n;
    }
    return best;
  });
}
module.exports.firstVisibleHeader = firstVisibleHeader;
async function sortBy(page, title, label = '降順') {
  const h = page.locator('[role="columnheader"]', { hasText: title }).first();
  await h.hover();
  await page.locator(`button[aria-label="${title} の列メニュー"]`).first().click();
  await page.waitForTimeout(200);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="menuitemradio"]')].map((m) => m.textContent.trim()));
  const item = page.locator('[role="menuitem"],[role="menuitemradio"]', { hasText: label }).first();
  await item.click();
  await page.waitForTimeout(200);
  return items;
}
module.exports.sortBy = sortBy;
