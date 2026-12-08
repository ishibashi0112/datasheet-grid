const { open, click, rclick } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000&failRate=0&track=1', { dpr: 2 });
  await page.emulateMedia({ forcedColors: 'active' });
  await page.waitForTimeout(300);
  // 範囲 + メニュー(押せない項目のある構成: 1 行目をずらす)
  await click(page, 'T000003', 'amount');
  await rclick(page, 'T000003', 'amount');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.screenshot({ path: 'shots/forced-menu.png', clip: { x: 500, y: 150, width: 560, height: 520 } });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/forced-note.png', clip: { x: 380, y: 150, width: 700, height: 420 } });
  await page.keyboard.press('Escape');
  await browser.close();
  const o2 = await open('rows=2000&failRate=0&loading=1', { dpr: 2 });
  await o2.page.emulateMedia({ forcedColors: 'active' });
  await rclick(o2.page, 'T000003', 'memo');
  await o2.page.screenshot({ path: 'shots/forced-menu-loading.png', clip: { x: 380, y: 150, width: 600, height: 520 } });
  await o2.page.emulateMedia({ forcedColors: 'none' });
  await o2.page.waitForTimeout(200);
  await o2.page.screenshot({ path: 'shots/menu-loading.png', clip: { x: 380, y: 150, width: 600, height: 520 } });
  await o2.browser.close();
})();
