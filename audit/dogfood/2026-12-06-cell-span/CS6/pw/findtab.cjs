const { chromium } = require('playwright');
(async () => {
  const out = {};
  for (const port of process.argv.slice(2)) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1400, height: 1150 } });
    await page.goto(`http://127.0.0.1:${port}/?scene=main`);
    await page.waitForSelector('.ssg-body-row[data-row-key]', { timeout: 15000 });
    await page.waitForTimeout(1200);
    const c = page.locator('.ssg-body-row [data-ssg-col-key="name"]').first();
    await c.click();
    await page.keyboard.press('Control+h');
    await page.waitForTimeout(300);
    const fe = () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}[${a.getAttribute('aria-label') || a.textContent?.slice(0, 20)}] value=${'value' in a ? a.value : ''}`; });
    const r = [await fe()];
    await page.keyboard.type('ボルト');
    await page.waitForTimeout(300);
    r.push(await fe());
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(80); r.push('Tab → ' + (await fe())); }
    await page.keyboard.type('X');
    r.push('type X → ' + (await fe()));
    out[port] = r;
    await browser.close();
  }
  console.log(JSON.stringify(out, null, 1));
})();
