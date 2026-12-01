const { open, shot, cellLocator, rowOf, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5616/');
  const ids = await page.evaluate(() => { const r = window.__rows; const a = r.filter(x => x.product === 'PRD-01A'); const b = r.filter(x => x.product === 'PRD-01B'); return [a[a.length - 2].id, a[a.length - 1].id, b[0].id, b[1].id]; });
  await page.evaluate(() => window.__grid.scrollToCell?.(28, 2));
  await page.waitForTimeout(300);
  const c = await cellLocator(page, ids[0], 'partCode');
  await c.scrollIntoViewIfNeeded();
  await c.click();
  for (const code of ['p-000010', 'p-000020', 'p-000030', 'p-000040']) {
    await page.keyboard.type(code, { delay: 0 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(300);
  const got = [];
  for (const id of ids) got.push([id, (await rowOf(page, id)).partCode]);
  const bar = await page.evaluate(() => document.querySelector('.ssg-root')?.querySelector('[class*=bottom]')?.textContent);
  console.log(JSON.stringify(got), bar);
  console.log(await shot(page, '18-group-boundary'));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
