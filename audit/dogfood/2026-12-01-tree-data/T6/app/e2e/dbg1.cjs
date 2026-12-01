const { launch, cellBox, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const sub = rows.find((r) => r.managerId === L1.id);
    return { S1, sub };
  });
  await page.evaluate((k) => window.__grid.revealRow(k), p.S1.id);
  await page.waitForTimeout(300);
  console.log('ac0', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await page.locator(`.ssg-body-row[data-pane="left"][data-row-key="${p.S1.id}"] .ssg-row-header-cell`).click();
  console.log('ac1', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  const b = await cellBox(page, p.sub.id, 'title');
  console.log('box', JSON.stringify(b));
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
  await page.waitForTimeout(200);
  console.log('ac2', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await shot(page, 'dbg1');
  await browser.close();
})();
