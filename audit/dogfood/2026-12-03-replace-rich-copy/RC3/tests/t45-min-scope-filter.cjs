// 最小再現: 絞り込み中に 2 行を範囲にして 1 件ずつ置換 → 範囲を使い切ると範囲の外を置換する
const { chromium } = require('playwright');
const mode = process.argv[2] ?? 'filter';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(`http://localhost:5663/min-next.html?mode=${mode}`);
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400);
  const cells = page.locator('[data-ssg-col-key=maker][role=gridcell]');
  const a = await cells.nth(0).boundingBox(); const b = await cells.nth(1).boundingBox();
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 5 }); await page.mouse.up();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)'); await page.waitForTimeout(300);
  await page.getByLabel('選んだ範囲だけ').check();
  await page.getByLabel('置換後の文字').click();
  await page.keyboard.type('株式会社');
  console.log('範囲 = あ・い, 件数', await page.locator('.ssg-find-bar-count').textContent());
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    console.log(`置換 #${i}: 件数 ${await page.locator('.ssg-find-bar-count').textContent()} / 選んだ範囲だけ=${await page.getByLabel('選んだ範囲だけ').isChecked()} / 知らせ「${await page.locator('.ssg-find-bar-message').textContent()}」 / rows ${JSON.stringify(await page.evaluate(() => window.__rows().map((r) => r.maker)))}`);
  }
  await page.screenshot({ path: `${__dirname}/../shots/45-min-scope-${mode}.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
