const { open, shot, cellLocator, rowOf, editorState } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const out = {};
  const r1 = await rowOf(page, 'r1');
  await (await cellLocator(page, 'r1', 'partCode')).click();
  await page.keyboard.type('p-000403');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const after = await rowOf(page, 'r1');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  const undone = await rowOf(page, 'r1');
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(200);
  const redone = await rowOf(page, 'r1');
  const pick = (r) => [r.partCode, r.spec, r.unit, r.supplier, r.category, r.unitPrice].join('|');
  out.undo = { before: pick(r1), after: pick(after), undone: pick(undone), redone: pick(redone), changes: await page.evaluate(() => window.__rowsChanges) };
  // 列メニュー: 仕入先でグループ化
  const hdr = page.locator('.ssg-header-cell[data-ssg-col-key=supplier], [role=columnheader][data-ssg-col-key=supplier]').first();
  await hdr.hover();
  await page.waitForTimeout(200);
  await hdr.click({ button: 'right' });
  await page.waitForTimeout(400);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem], [role=menuitemradio]')].map(e => e.textContent.trim()));
  out.menuItems = items;
  console.log(await shot(page, '11-colmenu'));
  const grp = page.locator('[role=menuitem]', { hasText: 'グループ化' }).first();
  if (await grp.count()) {
    await grp.click();
    await page.waitForTimeout(500);
    out.groupLabels = await page.evaluate(() => [...document.querySelectorAll('.ssg-group-cell')].slice(0, 6).map(e => e.textContent.trim()));
    console.log(await shot(page, '11-group-by-supplier'));
  }
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
