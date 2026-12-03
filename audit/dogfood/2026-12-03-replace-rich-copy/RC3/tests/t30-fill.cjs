// 検索バーを開いたままフィルハンドルで下へ埋める → 件数と印、元に戻す
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  await L.openReplace(page, '小林ラボ', '小林研究所');
  console.log('count before', await page.locator('.ssg-find-bar-count').textContent());
  // 行 1 のメーカー(合同会社小林ラボ)を選んで、右下の四角を行 4 まで引く
  await page.locator('[data-row-key="1"] [data-ssg-col-key="maker"]').first().click();
  const h = page.locator('.ssg-fill-handle, [data-ssg-fill-handle]').first();
  console.log('fill handle found', await h.count());
  const hb = await h.boundingBox();
  const target = await page.locator('[data-row-key="4"] [data-ssg-col-key="maker"]').first().boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
  await page.mouse.move(target.x + 30, target.y + 18, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(600);
  console.log('makers 1-4', await page.evaluate(() => window.__rc3.rows().slice(0, 4).map((r) => r.maker).join(' | ')));
  console.log('count after fill', await page.locator('.ssg-find-bar-count').textContent(), '| marks visible', await page.locator('.ssg-find-mark').count());
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click(); await page.waitForTimeout(600);
  console.log('after replaceAll', await page.locator('.ssg-find-bar-message').textContent(), await page.evaluate(() => window.__rc3.rows().slice(0, 4).map((r) => r.maker).join(' | ')));
  await page.locator('[data-row-key="8"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('undo 1', await page.evaluate(() => window.__rc3.rows().slice(0, 4).map((r) => r.maker).join(' | ')));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('undo 2', await page.evaluate(() => window.__rc3.rows().slice(0, 4).map((r) => r.maker).join(' | ')), await page.evaluate(() => window.__rc3.handle().getChanges().cellCount));
  await L.shot(page, '30-fill');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
