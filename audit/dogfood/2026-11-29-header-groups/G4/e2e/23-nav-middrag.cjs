const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/settings');
  await page.waitForTimeout(500);
  await page.click('[data-testid=nav-employees]');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1000);
  // グループの掴み手を掴んで動かしている途中で戻る
  const cg = await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"]').boundingBox();
  await page.mouse.move(cg.x + 40, cg.y + cg.height / 2);
  await page.waitForTimeout(300);
  const g = await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-grip').boundingBox();
  await page.mouse.move(g.x + 4, g.y + 6);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(g.x + 4 + 60 * i, g.y + 6);
  await page.waitForTimeout(200);
  const during = await page.evaluate(() => [...document.body.children].map((e) => e.className || e.tagName).join(' | '));
  await page.goBack();
  await page.waitForTimeout(800);
  await page.mouse.move(600, 500);
  await page.mouse.up();
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ ghosts: document.querySelectorAll('[data-grid-drag-ghost], .ssg-col-drag-float, .ssg-tooltip').length, bodyChildren: [...document.body.children].map((e) => e.className || e.tagName).join(' | '), cursor: getComputedStyle(document.body).cursor, userSelect: getComputedStyle(document.body).userSelect }));
  console.log({ during, after });
  // セルの編集中に移動
  await page.click('[data-testid=nav-employees]');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(800);
  const c = await page.locator('.ssg-body-cell[data-ssg-col-key="name"]').first().boundingBox();
  await page.mouse.dblclick(c.x + 20, c.y + 10);
  await page.keyboard.type('テスト');
  await page.click('[data-testid=nav-settings]');
  await page.waitForTimeout(800);
  console.log('after nav while editing: editors left', await page.evaluate(() => document.querySelectorAll('.ssg-cell-editor, .ssg-select-editor-popover').length));
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
