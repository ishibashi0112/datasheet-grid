const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1150 }, reducedMotion: 'reduce' });
  await page.goto(`http://127.0.0.1:${process.argv[2]}/?scene=main`);
  await page.waitForTimeout(1500);
  const b = await page.locator('.ssg-body-row[data-row-key="it-1"] [data-ssg-col-key="name"]').first().boundingBox();
  await page.mouse.click(b.x+20, b.y+10);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  await page.keyboard.type('ヒューズ');
  await page.keyboard.press('Tab');
  await page.keyboard.type('フューズ');
  console.log(await page.evaluate(() => document.activeElement.outerHTML.slice(0,200)));
  try { await page.getByRole('button', { name: 'すべて置換' }).click({ timeout: 3000 }); } catch (e) { console.log(e.message.slice(0, 1500)); }
  await browser.close();
})();
