const { open, cellLocator, rowOf } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5616/?partlabel=1');
  const r1 = await rowOf(page, 'r1');
  await (await cellLocator(page, 'r1', 'partCode')).click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  const text = await page.evaluate(() => navigator.clipboard.readText());
  await (await cellLocator(page, 'r2', 'partCode')).click();
  const t0 = Date.now();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  const r2 = await rowOf(page, 'r2');
  console.log('copied', JSON.stringify(text), 'from', r1.partCode, r1.spec, '→ pasted value', r2.partCode, '(spec column unchanged:', r2.spec + ')', 'paste ms ~', Date.now() - t0);
  // 1 列を範囲でコピーして同じ所へ貼り直す(値が変わらないはず)
  await (await cellLocator(page, 'r3', 'partCode')).click();
  await (await cellLocator(page, 'r8', 'partCode')).click({ modifiers: ['Shift'] });
  const before = await page.evaluate(() => window.__rows.slice(2, 8).map(r => r.partCode));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__rows.slice(2, 8).map(r => r.partCode));
  console.log('copy→paste same range', JSON.stringify(before), '→', JSON.stringify(after));
  await page.click('[data-testid=show-csv]');
  await page.waitForTimeout(200);
  console.log((await page.textContent('[data-testid=csv]')).split('\n').slice(1, 3).join('\n'));
  await browser.close();
})();
