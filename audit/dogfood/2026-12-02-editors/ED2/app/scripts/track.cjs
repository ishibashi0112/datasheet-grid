const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const marks = () => page.locator('.ssg-body-cell--unsaved').count();
  const tagsOp = async (id, keys) => { await (await cell(page, id, 'tags')).click(); await page.keyboard.press('Enter'); for (const k of keys) await page.keyboard.press(k); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  log('r2 tags', JSON.stringify((await row(page, 2)).tags));
  await tagsOp(2, ['Home', 'Space']); // add client
  log('after add', JSON.stringify((await row(page, 2)).tags), 'marks', await marks());
  await tagsOp(2, ['Home', 'Space']); // remove client
  log('after remove', JSON.stringify((await row(page, 2)).tags), 'marks', await marks(), 'changes', (await page.evaluate(() => window.__grid.getChanges().cellCount)));
  // paste same content in different order
  await page.evaluate(() => navigator.clipboard.writeText('urgent, billable'));
  await (await cell(page, 2, 'tags')).click();
  const n0 = await page.evaluate(() => window.__rowsChanges.length);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  log('paste same content reordered: rowsChanges +', (await page.evaluate(() => window.__rowsChanges.length)) - n0, 'marks', await marks());
  // change then undo
  await tagsOp(3, ['End', 'Space']);
  log('r3 after change', JSON.stringify((await row(page, 3)).tags), 'marks', await marks());
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  log('r3 after undo', JSON.stringify((await row(page, 3)).tags), 'marks', await marks());
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(200);
  log('r3 after redo', JSON.stringify((await row(page, 3)).tags), 'marks', await marks());
  // Delete on multi -> []
  await (await cell(page, 4, 'tags')).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  log('r4 after Delete', JSON.stringify((await row(page, 4)).tags));
  await (await cell(page, 4, 'time')).click();
  await page.keyboard.press('Delete');
  await (await cell(page, 4, 'approvedAt')).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  const r4 = await row(page, 4);
  log('r4 time/approvedAt after Delete', JSON.stringify([r4.time, r4.approvedAt]));
  // revert (Discard)
  const ch = await page.evaluate(() => window.__grid.getChanges());
  log('changes', JSON.stringify(ch.rows.map((r) => [r.rowKey, r.columnKeys, r.columnKeys.map((k) => r.original[k])])));
  await page.locator('button', { hasText: 'Discard' }).click();
  await page.waitForTimeout(300);
  const r4b = await row(page, 4);
  log('after discard r3/r4', JSON.stringify((await row(page, 3)).tags), JSON.stringify([r4b.tags, r4b.time, r4b.approvedAt]), 'marks', await marks());
  console.log(logs.join('\n'));
  await browser.close();
})();
