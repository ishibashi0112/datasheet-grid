// After "Paste" can't read the clipboard and says "Press Ctrl+V", where does Ctrl+V paste?
const { chromium } = require('playwright');
const L = require('./lib');
(async () => {
  for (const mode of ['denied', 'unavailable']) {
    const b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.grantPermissions(['clipboard-write'], { origin: L.BASE });
    if (mode === 'unavailable') await ctx.addInitScript(() => { Object.defineProperty(Clipboard.prototype, 'readText', { value: undefined }); });
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    await L.gotoGrid(page, '/orders?fail=0');
    // the user had o-1 / customer active before
    await L.clickCell(page, 'o-1', 'customer');
    await page.evaluate(() => navigator.clipboard.writeText('PASTED'));
    // right-click a different cell outside the selection and choose Paste
    await L.clickCell(page, 'o-5', 'note', { button: 'right' });
    await page.waitForTimeout(200);
    const items = (await L.menuItems(page)).filter((i) => /Paste/.test(i));
    console.log(mode, 'paste item', JSON.stringify(items));
    if (!items[0].startsWith('(x)')) await L.clickMenuItem(page, 'Paste');
    else await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const notice = await page.evaluate(() => [...document.querySelectorAll('.ssg-grid-notice')].map((e) => e.textContent));
    console.log(mode, 'notice', JSON.stringify(notice), 'active', JSON.stringify(await page.evaluate(() => window.__mn2.handle().getActiveCell())));
    // the user follows the hint and presses Ctrl+V
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(500);
    const r = await L.rows(page);
    console.log(mode, 'after Ctrl+V: o-1.customer', JSON.stringify(r[0].customer), 'o-5.note', JSON.stringify(r[4].note));
    await page.screenshot({ path: `${L.SHOTS}/s6b-${mode}.png` });
    await b.close();
  }
})();
