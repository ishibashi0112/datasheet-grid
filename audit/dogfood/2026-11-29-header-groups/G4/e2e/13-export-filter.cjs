const { open, BASE } = require('./lib.cjs');
(async () => {
  const tag = process.argv[2] || 'prod';
  const { browser, page, logs } = await open({ clipboard: true });
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1200);
  await page.click('[data-testid=export-csv]');
  let csv = await page.evaluate(() => window.__lastCsv);
  console.log('CSV head (open):\n' + csv.split('\r\n').slice(0, 4).join('\n'));
  const gd = await page.evaluate(() => window.__grid.getExportData({ includeColumnGroups: true }).columnGroups);
  console.log('getExportData.columnGroups', JSON.stringify(gd));
  // 連絡先・今月を閉じてから
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('contact', false); window.__grid.setColumnGroupOpen('attCur', false); });
  await page.waitForTimeout(300);
  await page.click('[data-testid=export-csv]');
  csv = await page.evaluate(() => window.__lastCsv);
  console.log('CSV head (closed contact, attCur):\n' + csv.split('\r\n').slice(0, 4).join('\n'));
  // setColumnGroupOpen の警告(開閉できないグループ / 無いキー)
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('basic', false); window.__grid.setColumnGroupOpen('nope', false); });
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('contact', true); window.__grid.setColumnGroupOpen('attCur', true); });
  await page.waitForTimeout(300);

  // 部署の列フィルター(set)を列メニューから
  const h = await page.locator('.ssg-header-row [data-ssg-col-key="department"]').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
  const mb = await page.locator('.ssg-header-row [data-ssg-col-key="department"] .ssg-icon-btn').boundingBox();
  await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: /フィルター/ }).first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/13-${tag}-filter-popover.png` });
  const pop = page.locator('.ssg-filter-popover');
  console.log('popover visible', await pop.isVisible());
  // 「すべて選択」を外して営業部だけ
  const txt = await pop.innerText();
  console.log('popover text:', txt.split('\n').slice(0, 14).join(' / '));
  const all = pop.getByText('すべて選択', { exact: false }).first();
  if (await all.count()) await all.click();
  await pop.getByText('営業部', { exact: true }).first().click();
  await page.waitForTimeout(200);
  const applyBtn = pop.getByRole('button', { name: /適用|OK/ }).first();
  if (await applyBtn.count()) await applyBtn.click();
  await page.waitForTimeout(600);
  console.log('bar after filter:', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((e) => e.textContent).join(' | ')));
  await page.screenshot({ path: `shots/13-${tag}-filtered.png`, clip: { x: 0, y: 110, width: 1400, height: 330 } });
  console.log('group cells after filter:', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.getAttribute('data-ssg-col-group')).join(',')));
  console.log(logs.join('\n'));
  await browser.close();
})();
