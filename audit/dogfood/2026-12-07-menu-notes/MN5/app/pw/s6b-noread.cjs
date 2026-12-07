const { chromium } = require('playwright');
const L = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  for (const mode of ['no-readText', 'no-clipboard']) {
    const context = await browser.newContext({ viewport: { width: 1400, height: 800 } });
    await context.addInitScript((mode) => {
      if (mode === 'no-readText') delete Clipboard.prototype.readText;
      else Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => undefined, configurable: true });
    }, mode);
    const page = await context.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(m.text()));
    page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
    await page.goto('http://localhost:5785/');
    await page.waitForFunction(() => window.__mn5?.log.some((e) => e.kind === 'loaded'));
    await page.waitForTimeout(400);
    console.log(mode, 'typeof readText', await page.evaluate(() => typeof navigator.clipboard?.readText));
    await L.rightClickCell(page, 'H-000005', 'staff');
    console.log(mode, JSON.stringify(await L.menuItems(page)));
    await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s6b-${mode}.png`, clip: { x: 300, y: 280, width: 400, height: 140 } });
    // コピーの項目も試す
    await L.chooseMenu(page, 'コピー');
    await page.waitForTimeout(300);
    console.log(mode, 'after copy notice', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-grid-notice')?.textContent ?? null)));
    console.log(mode, 'LOGS', logs.filter((l) => !l.includes('EFFECT_WRITES') && !l.startsWith('[vite]')).join('\n'));
    await context.close();
  }
  await browser.close();
})();
