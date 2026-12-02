const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const n = () => page.evaluate(() => (window.__rowsChanges || []).length);
  const pasteSame = async (id, col, text) => {
    await page.evaluate((t) => navigator.clipboard.writeText(t), text);
    await (await cell(page, id, col)).click();
    const a = await n();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    return (await n()) - a;
  };
  const r2 = await row(page, 2);
  log('memo same', await pasteSame(2, 'memo', r2.memo));
  log('time same', await pasteSame(2, 'time', r2.time));
  log('dt same (display form)', await pasteSame(2, 'approvedAt', r2.approvedAt.replace('T', ' ')));
  log('tags same order', await pasteSame(2, 'tags', r2.tags.join(', ')));
  log('tags same reversed', await pasteSame(2, 'tags', [...r2.tags].reverse().join(', ')));
  log('category same label', await pasteSame(2, 'category', 'Supplies'));
  // first change something to have history, then do same-paste, then undo once
  await (await cell(page, 5, 'memo')).click();
  await page.keyboard.type('X');
  await page.keyboard.press('Enter');
  await pasteSame(2, 'tags', [...r2.tags].reverse().join(', '));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  log('after one undo, r5 memo =', JSON.stringify((await row(page, 5)).memo), '(X means the undo was spent on the no-op paste)');
  console.log(logs.join('\n'));
  await browser.close();
})();
