const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3762';
async function open(path = '/', opts = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: !!opts.touch,
    isMobile: !!opts.mobile,
    colorScheme: opts.colorScheme || 'light',
  });
  if (opts.clipboard) await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + path);
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(opts.wait ?? 800);
  return { browser, ctx, page, logs };
}
// セルの要素を行キーと列キーで探す
async function cellBox(page, rowKey, colKey) {
  return page.evaluate(([rk, ck]) => {
    const els = [...document.querySelectorAll(`[data-row-key="${rk}"] [data-col-key="${ck}"], [data-row-key="${rk}"][data-col-key="${ck}"]`)];
    const el = els[0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cls: el.className, attrs: [...el.attributes].map((a) => `${a.name}=${a.value}`).join(' ') };
  }, [rowKey, colKey]);
}
async function active(page) {
  return page.evaluate(() => {
    const g = window.__grid;
    const s = g?.getSelection?.();
    return s;
  });
}
module.exports = { open, cellBox, active, BASE };
