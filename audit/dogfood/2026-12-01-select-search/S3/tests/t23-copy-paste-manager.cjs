const { launch, BASE, cellOf, rowOf, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  const txt = async (id) => page.evaluate((id) => document.querySelector(`.ssg-body-row[data-row-key="${id}"] [data-ssg-col-key="managerId"]`).textContent, id);
  console.log('before: E00021', await txt('E00021'), '/ E00022', await txt('E00022'));
  await cellOf(page, 'E00021', 'managerId').click();
  await page.keyboard.press('Control+c');
  await cellOf(page, 'E00022', 'managerId').click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  const a = await rowOf(page, 'E00021');
  const b = await rowOf(page, 'E00022');
  console.log('after paste: E00021 row', a.managerId, a.managerName, '| E00022 row', b.managerId, b.managerName, '| E00022 cell shows', await txt('E00022'));
  const bb = await cellOf(page, 'E00022', 'managerId').boundingBox(); await page.screenshot({ path: shot('23-copy-paste-manager.png'), clip: { x: 0, y: Math.max(0, bb.y - 80), width: 900, height: 160 } });
  await browser.close();
})();
