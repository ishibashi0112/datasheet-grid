const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  // 1) click next month and a day
  await (await cell(page, 3, 'date')).click();
  log('row3 before', (await row(page, 3)).date);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ssg-date-editor-popover');
  const dlg = page.locator('.ssg-date-editor-popover');
  log('title', await dlg.locator('.ssg-dp-nav-title').innerText());
  log('pressed', await dlg.locator('[aria-pressed="true"]').getAttribute('aria-label'));
  await dlg.locator('.ssg-dp-nav-btn[aria-label="Next"]').click();
  log('title after next', await dlg.locator('.ssg-dp-nav-title').innerText());
  await dlg.locator('[aria-label="2026-10-10"]').click();
  await page.waitForTimeout(200);
  log('row3 after click 10/10', (await row(page, 3)).date, 'editor:', (await editorInfo(page))?.tag);
  // 2) typing 12/5 -> calendar moves
  await (await cell(page, 4, 'date')).click();
  await page.keyboard.type('3/14');
  await page.waitForTimeout(200);
  log('typing 3/14 title', await page.locator('.ssg-dp-nav-title').innerText(), 'pressed', await page.locator('.ssg-date-editor-popover [aria-pressed="true"]').getAttribute('aria-label'));
  await page.keyboard.press('Enter');
  log('row4', (await row(page, 4)).date);
  for (const t of ['2026年12月5日', '20261205', '1205', '12/5', '2027/1/31', '２０２６／１２／６', 'tomorrow', '2/30']) {
    await (await cell(page, 4, 'date')).click();
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const ed = await editorInfo(page);
    const still = ed && ed.tag === 'INPUT';
    let msg = '';
    if (still) msg = await page.locator('.ssg-date-editor-popover').innerText().catch(() => '');
    log(JSON.stringify(t), '->', (await row(page, 4)).date, still ? 'STILL EDITING msg=' + JSON.stringify(msg.split('\n')[0]) : '');
    if (still) {
      await page.screenshot({ path: 'shots/date-invalid.png', clip: { x: 0, y: 150, width: 600, height: 520 } });
      await page.keyboard.press('Escape');
    }
  }
  // 3) Today / Clear
  await (await cell(page, 5, 'date')).click();
  await page.keyboard.press('Enter');
  await page.locator('.ssg-date-editor-popover').getByText('Today').click();
  await page.waitForTimeout(150);
  log('Today ->', (await row(page, 5)).date);
  await (await cell(page, 5, 'date')).click();
  await page.keyboard.press('Enter');
  await page.locator('.ssg-date-editor-popover').getByText('Clear').click();
  await page.waitForTimeout(150);
  log('Clear ->', (await row(page, 5)).date);
  // 4) Escape cancels typed
  await (await cell(page, 6, 'date')).click();
  const b6 = (await row(page, 6)).date;
  await page.keyboard.type('1/1');
  await page.keyboard.press('Escape');
  log('Escape', b6, '->', (await row(page, 6)).date, 'popover visible', await page.locator('.ssg-date-editor-popover').count());
  // 5) ArrowUp/down
  await (await cell(page, 6, 'date')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  log('arrow editor', (await editorInfo(page)).value);
  await page.keyboard.press('Enter');
  log('arrow ->', (await row(page, 6)).date);
  // 6) month title -> month list -> year list
  await (await cell(page, 7, 'date')).click();
  await page.keyboard.press('Enter');
  await page.locator('.ssg-dp-nav-title').click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'shots/date-months.png', clip: { x: 0, y: 150, width: 600, height: 520 } });
  log('month view', (await page.locator('.ssg-date-editor-popover').innerText()).replace(/\n/g, ' '));
  await page.locator('.ssg-dp-nav-title').click();
  await page.waitForTimeout(150);
  log('year view', (await page.locator('.ssg-date-editor-popover').innerText()).replace(/\n/g, ' '));
  await page.screenshot({ path: 'shots/date-years.png', clip: { x: 0, y: 150, width: 600, height: 520 } });
  await page.keyboard.press('Escape');
  log('changes', JSON.stringify(await page.evaluate(() => window.__grid.getChanges().rows.map((r) => [r.rowKey, r.columnKeys, r.row.date]))));
  console.log(logs.join('\n'));
  await browser.close();
})();
