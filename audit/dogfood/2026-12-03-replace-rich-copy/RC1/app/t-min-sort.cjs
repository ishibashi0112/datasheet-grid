const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const mode of ['none', 'sort', 'filter']) {
    const page = await browser.newPage();
    const logs = []; page.on('console', m => { if (!/vite|DevTools/.test(m.text())) logs.push(m.text()); }); page.on('pageerror', e => logs.push(e.message));
    await page.goto('http://localhost:5661/min-sort.html?mode=' + mode);
    await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400);
    await page.locator('.ssg-body-cell').first().click();
    await page.keyboard.press('Control+h');
    await page.keyboard.type('(株)A');
    await page.locator('input[aria-label="置換後の文字"]').click();
    await page.keyboard.type('株式会社A');
    await page.waitForTimeout(300);
    const seq = [];
    for (let i = 0; i < 4; i++) {
      seq.push(await page.evaluate(() => document.querySelector('.ssg-find-bar-count').textContent + ' @' + document.querySelector('.ssg-body-cell[aria-selected=true]')?.textContent));
      await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    }
    const rows = await page.evaluate(() => window.rows.map(r => r.name));
    console.log(mode, '当たりの移り:', seq.join(' → '), '\n   4 回の後の値:', rows.join(', '), logs.length ? logs : '');
    await page.close();
  }
  await browser.close();
})();
