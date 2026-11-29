const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, 'shots');
async function open(url = 'http://localhost:5602/', opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, deviceScaleFactor: 1, ...opts.context });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  if (opts.clearStorage !== false) {
    await page.addInitScript(() => { if (!sessionStorage.getItem('__keep')) { localStorage.clear(); } });
  }
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  return { browser, context, page, logs, shot: (name) => page.screenshot({ path: path.join(SHOTS, name + '.png') }) };
}
module.exports = { open, SHOTS };
