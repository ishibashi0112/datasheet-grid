const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:5611/';
const SHOTS = path.join(__dirname, 'shots');

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'ja-JP',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (!/vite\]|React DevTools/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

const MAIN = '[aria-label="受注明細"]';
const MODAL = '[aria-label="納品先"]';
function cellSel(rowIdx, key, grid = MAIN) {
  return `${grid} .ssg-body-row[data-row-index="${rowIdx}"] [data-ssg-col-key="${key}"]`;
}
async function clickCell(page, rowIdx, key, opts = {}) {
  const loc = page.locator(cellSel(rowIdx, key, opts.grid)).first();
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (!box) throw new Error('no box ' + rowIdx + key);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: opts.clickCount || 1 });
  return box;
}
async function dblCell(page, rowIdx, key, opts = {}) {
  const loc = page.locator(cellSel(rowIdx, key, opts.grid)).first();
  const box = await loc.boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  return box;
}

async function shot(page, name, clip) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p, ...(clip ? { clip } : {}) });
  return p;
}

const rows = (page) => page.evaluate(() => window.__s1.rows());
const changeCount = (page) => page.evaluate(() => window.__s1.changes.length);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 開いている一覧の状態
async function listState(page) {
  return page.evaluate(() => {
    const lb = document.querySelector('[role="listbox"]');
    const cb = document.querySelector('[role="combobox"]');
    const opts = lb ? [...lb.querySelectorAll('[role="option"]')] : [];
    const status = [...document.querySelectorAll('[role="status"],[role="alert"]')].map((e) => `${e.getAttribute('role')}:${e.textContent}`);
    return {
      open: !!lb,
      input: cb ? cb.value : null,
      expanded: cb?.getAttribute('aria-expanded'),
      activedescendant: cb?.getAttribute('aria-activedescendant'),
      activeText: cb?.getAttribute('aria-activedescendant') ? document.getElementById(cb.getAttribute('aria-activedescendant'))?.textContent : null,
      options: opts.slice(0, 10).map((o) => o.textContent),
      setsize: opts[0]?.getAttribute('aria-setsize'),
      status,
    };
  });
}

async function ime(page, composing, committed) {
  const cdp = await page.context().newCDPSession(page);
  for (let i = 1; i <= composing.length; i++) {
    const t = composing.slice(0, i);
    await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length });
    await sleep(30);
  }
  await cdp.send('Input.insertText', { text: committed });
  await cdp.detach();
}

module.exports = { open, cellSel, clickCell, dblCell, shot, rows, changeCount, sleep, listState, ime, BASE, SHOTS, MAIN, MODAL };
