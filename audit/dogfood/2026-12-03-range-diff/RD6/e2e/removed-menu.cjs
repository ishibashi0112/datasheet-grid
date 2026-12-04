const { chromium } = require('playwright');
const { sleep, cellBox, takeLog } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  await page.goto('http://localhost:5676/?view=orders&diff=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(600);
  await page.click('[data-testid="import"]');
  await sleep(800);
  await takeLog(page);
  // 削除の行(J-00006)・変更のセル(J-00001 qty)・追加の行(I-0009)で右クリック
  for (const [rk, ck] of [['J-00006', 'product'], ['J-00001', 'qty'], ['I-0009', 'product']]) {
    const b = await cellBox(page, rk, ck);
    await page.mouse.click(b.x, b.y, { button: 'right' });
    await sleep(300);
    const panel = await page.locator('.ssg-menu-panel').count();
    const items = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    console.log(rk, ck, JSON.stringify({ panel, items, log: await takeLog(page) }));
    await page.keyboard.press('Escape');
    await sleep(200);
  }
  await browser.close();
})();
