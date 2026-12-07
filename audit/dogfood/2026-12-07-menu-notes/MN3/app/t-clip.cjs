const { chromium } = require('playwright');
const URL = 'http://localhost:5783/app/dist/index.html?rows=2000&failRate=0';
async function setup(opts) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  if (opts.grant) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5783' });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  if (opts.noRead) await page.addInitScript(() => { Object.defineProperty(Clipboard.prototype, 'readText', { value: undefined, configurable: true }); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__mn3 && window.__mn3.rows().length > 0);
  await page.waitForSelector('[role=row][data-row-key] [role=gridcell]');
  await page.waitForTimeout(800);
  return { browser, context, page, logs };
}
async function rc(page, rk, ck) {
  const b = await page.evaluate(([rk, ck]) => document.querySelector(`[role=row][data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).getBoundingClientRect().toJSON(), [rk, ck]);
  await page.mouse.click(b.x + 20, b.y + 10, { button: 'right' });
  await page.waitForTimeout(300);
}
(async () => {
  {
    const { browser, page, logs } = await setup({ grant: false });
    await rc(page, 'T000003', 'memo');
    const item = await page.evaluate(() => { const e = [...document.querySelectorAll('[role=menuitem]')].find((x) => x.textContent.startsWith('貼り付け')); return e && { text: e.textContent, dis: e.getAttribute('aria-disabled') }; });
    console.log('no permission: paste item', JSON.stringify(item));
    await page.getByRole('menuitem', { name: '貼り付け' }).click();
    await page.waitForTimeout(800);
    const hint = await page.evaluate(() => [...document.querySelectorAll('[role=status], [role=alert], .ssg-paste-hint, [class*="hint"], [class*="toast"]')].map((e) => e.className + ':' + e.textContent).filter((t) => t.trim().length > 2).slice(0, 5));
    console.log('after paste (denied):', JSON.stringify(hint));
    await page.screenshot({ path: 'shots/paste-denied.png' });
    console.log('logs', logs.filter((l) => !/DevTools/.test(l)).join(' | '));
    await browser.close();
  }
  {
    const { browser, page, logs } = await setup({ grant: true, noRead: true });
    await rc(page, 'T000003', 'memo');
    const item = await page.evaluate(() => { const e = [...document.querySelectorAll('[role=menuitem]')].find((x) => x.textContent.startsWith('貼り付け')); return e && { text: e.textContent, dis: e.getAttribute('aria-disabled'), ks: e.getAttribute('aria-keyshortcuts') }; });
    console.log('no readText: paste item', JSON.stringify(item));
    await page.screenshot({ path: 'shots/paste-noread.png', clip: { x: 380, y: 200, width: 500, height: 200 } });
    console.log('logs', logs.filter((l) => !/DevTools/.test(l)).join(' | '));
    await browser.close();
  }
  {
    // 外のアプリから CRLF の TSV
    const { browser, page } = await setup({ grant: true });
    await page.evaluate(() => navigator.clipboard.writeText('外の摘要1\t1,234\r\n外の摘要2\t５６７８\r\n'));
    await rc(page, 'T000003', 'memo');
    await page.getByRole('menuitem', { name: '貼り付け' }).click();
    await page.waitForTimeout(500);
    console.log('CRLF TSV paste:', JSON.stringify(await page.evaluate(() => window.__mn3.rows().slice(2, 5).map((r) => [r.id, r.memo, r.amount]))));
    await browser.close();
  }
})();
