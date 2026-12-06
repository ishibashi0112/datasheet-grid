// Playwright の共通の部品
const { chromium } = require('playwright');

async function open(port, path, { width = 1400, height = 900, query = 'delay=300', dsf = 1, colorScheme } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, colorScheme });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://localhost:${port}` });
  const page = await context.newPage();
  const msgs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (/\[vite\]|React DevTools/.test(t)) return;
    msgs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
  await page.goto(`http://localhost:${port}/?${query}#/${path}`);
  return { browser, context, page, msgs };
}

// 見えている行のセル(中央か左のペイン)
function cellSel(rowIndex, key) {
  return `.ssg-body-row[data-row-index="${rowIndex}"] [data-ssg-col-key="${key}"]`;
}

async function clickCell(page, rowIndex, key, opts = {}) {
  const el = page.locator(cellSel(rowIndex, key)).first();
  await el.waitFor({ state: 'attached', timeout: 5000 });
  const box = await el.boundingBox();
  if (!box) throw new Error(`no box ${rowIndex} ${key}`);
  if (opts.dbl) await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, opts);
  return box;
}

async function cellText(page, rowIndex, key) {
  return page.locator(cellSel(rowIndex, key)).first().textContent();
}

async function takeLog(page) {
  return page.evaluate(() => {
    const l = window.__log.splice(0);
    return l.map(({ t, ...rest }) => rest);
  });
}

async function serverLog(page) {
  return page.evaluate(() => window.__serverLog.splice(0).map(({ at, ...r }) => r));
}

async function sig(page) {
  return page.evaluate(() => {
    const root = document.querySelector('.ssg-root');
    const grid = document.querySelector('[role="grid"]');
    const center = [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].slice(0, 6).map((r) => `${r.getAttribute('data-row-index')}|${r.getAttribute('aria-rowindex')}|${r.textContent}`);
    const left = [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].slice(0, 3).map((r) => r.textContent);
    return {
      rootCls: root?.className,
      ariaBusy: grid?.getAttribute('aria-busy'),
      ariaRowcount: grid?.getAttribute('aria-rowcount'),
      ariaColcount: grid?.getAttribute('aria-colcount'),
      bottom: (document.querySelector('.ssg-bottom-bar, .ssg-statusbar, .my-bottombar')?.textContent || '').trim(),
      center,
      left,
      unsavedMarks: document.querySelectorAll('.ssg-unsaved-mark').length,
      selection: !!document.querySelector('.ssg-selection-overlay, [class*="selection-overlay"]'),
      pager: !!document.querySelector('.ssg-pager'),
    };
  });
}

module.exports = { open, cellSel, clickCell, cellText, takeLog, serverLog, sig };
