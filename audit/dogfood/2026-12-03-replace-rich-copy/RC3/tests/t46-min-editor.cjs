// 最小再現: 10 万行のすべて置換を押してすぐセルをダブルクリック → 置換が終わってから何も変えずに Enter
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5663/min-next.html?mode=none&n=100000');
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500);
  await page.locator('[data-ssg-col-key=maker][role=gridcell]').first().click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)'); await page.waitForTimeout(800);
  await page.getByLabel('置換後の文字').click(); await page.keyboard.type('株式会社');
  const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.argv[2] ?? 4) });
  await page.getByRole('button', { name: 'すべて置換' }).click();
  await page.locator('[data-ssg-col-key=maker][role=gridcell]').nth(2).dblclick();
  const s1 = await page.evaluate(() => ({ editor: document.querySelector('.ssg-cell-editor-input')?.value, msg: document.querySelector('.ssg-find-bar-message')?.textContent }));
  await page.waitForFunction(() => /件を置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent ?? ''));
  await page.waitForTimeout(300);
  const s2 = await page.evaluate(() => ({ editor: document.querySelector('.ssg-cell-editor-input')?.value, row3: window.__rows()[2].maker, msg: document.querySelector('.ssg-find-bar-message')?.textContent }));
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('dblclick 直後', JSON.stringify(s1), '\n置換の後', JSON.stringify(s2), '\nEnter の後 row3 =', await page.evaluate(() => window.__rows()[2].maker), '/ 残った (株) =', await page.evaluate(() => window.__rows().filter((r) => r.maker.includes('(株)')).length));
  await browser.close();
})();
