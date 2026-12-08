const { chromium } = require('playwright');
(async () => {
  for (const ver of ['old', 'new']) for (const menu of ['none', 'true']) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
    await page.addInitScript(() => { window.__ctx = []; window.addEventListener('contextmenu', (e) => window.__ctx.push({ prevented: e.defaultPrevented, t: e.target.className })); document.addEventListener('contextmenu', (e) => window.__ctx.push({ doc: true, prevented: e.defaultPrevented }), true); });
    await page.goto(`http://localhost:5783/min-${ver}/dist/index.html?menu=${menu}&hf=1`);
    await page.waitForSelector('.ssg-header-filter-input');
    await page.waitForTimeout(300);
    const b = await page.evaluate(() => document.querySelector('.ssg-header-filter-input').getBoundingClientRect().toJSON());
    await page.mouse.click(b.x + 20, b.y + 8, { button: 'right' });
    await page.waitForTimeout(300);
    console.log(ver, menu, JSON.stringify(await page.evaluate(() => window.__ctx)), 'menu', await page.evaluate(() => !!document.querySelector('[role=menu]')));
    await browser.close();
  }
})();
