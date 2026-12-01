const { open, cellLocator, rowOf, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5616/');
  const ids = await page.evaluate(() => window.__rows.filter(r => r.unit !== 'kg' && r.unit !== 'm').slice(0, 3).map(r => r.id));
  await (await cellLocator(page, ids[0], 'unit')).click();
  await page.keyboard.type('k'); await page.keyboard.press('ArrowDown'); const a = await editorState(page);
  await page.keyboard.type('x'); const b = await editorState(page);
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  console.log('k ↓ x Enter:', a.highlighted, '→', b.value, b.highlighted, '=>', (await rowOf(page, ids[0])).unit);
  await (await cellLocator(page, ids[1], 'unit')).click();
  await page.keyboard.type('m'); const c = await editorState(page);
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  console.log('m Enter:', c.highlighted, c.setsize, '=>', (await rowOf(page, ids[1])).unit);
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
