const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, 'shots');
const URL = process.env.URL || 'http://127.0.0.1:5605/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: !!opts.hasTouch,
    isMobile: !!opts.isMobile,
    reducedMotion: opts.reducedMotion || 'no-preference',
    forcedColors: opts.forcedColors || 'none',
    locale: 'ja-JP',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(opts.url || URL);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}
async function shot(page, name, clip) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p, clip });
  return p;
}
async function box(page, sel) {
  const el = await page.$(sel);
  if (!el) throw new Error('no element ' + sel);
  return el.boundingBox();
}
async function drag(page, from, to, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}
const activeInfo = (page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    return a ? `${a.tagName}.${a.className} ${a.getAttribute('aria-label') || ''} id=${a.id}` : 'null';
  });
module.exports = { open, shot, box, drag, activeInfo, SHOTS, URL };
