const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/nofeat');
  const out = [];
  // time
  await (await cell(page, 1, 'time')).click();
  await page.keyboard.press('Enter');
  out.push(['time editor', await editorInfo(page)]);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('930');
  await page.keyboard.press('Enter');
  out.push(['time after 930', (await row(page, 1)).time]);
  await (await cell(page, 1, 'time')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('9:30 PM');
  await page.keyboard.press('Enter');
  out.push(['time after 9:30 PM', (await row(page, 1)).time]);
  // date calendar -> native
  await (await cell(page, 1, 'date')).click();
  await page.keyboard.press('Enter');
  out.push(['date editor', await editorInfo(page)]);
  await page.keyboard.press('Escape');
  // datetime
  await (await cell(page, 1, 'approvedAt')).click();
  await page.keyboard.press('Enter');
  out.push(['datetime editor', await editorInfo(page)]);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('2026-12-05 9:30');
  await page.keyboard.press('Enter');
  out.push(['datetime after', (await row(page, 1)).approvedAt]);
  // multi
  await (await cell(page, 1, 'tags')).click();
  await page.keyboard.press('Enter');
  out.push(['tags editor', await editorInfo(page)]);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Urgent, client');
  await page.keyboard.press('Enter');
  out.push(['tags after', (await row(page, 1)).tags]);
  await (await cell(page, 9, 'attendees')).click();
  await page.keyboard.press('Enter');
  out.push(['attendees editor', await editorInfo(page)]);
  await page.keyboard.press('Escape');
  out.push(['attendees cell text', await (await cell(page, 9, 'attendees')).innerText()]);
  await page.screenshot({ path: 'shots/nofeat-after.png' });
  out.push(['changes', await page.evaluate(() => window.__grid.getChanges().rows.map((r) => ({ k: r.rowKey, c: r.columnKeys })))]);
  for (const o of out) console.log(JSON.stringify(o));
  console.log(logs.join('\n'));
  await browser.close();
})();
