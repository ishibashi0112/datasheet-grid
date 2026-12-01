// キーボードだけで速く何行も入れる
const { open, shot, cellLocator } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const t0 = Date.now();
  // r1 の部品から: 品番を打って Enter で下へ、を 5 行
  await (await cellLocator(page, 'r1', 'partCode')).click();
  const codes = ['p-012345', 'p-000001', 'p-049999', 'p-020000', 'p-033333'];
  for (const c of codes) {
    await page.keyboard.type(c, { delay: 0 });
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(300);
  const got = await page.evaluate(() => window.__rows.slice(0, 5).map(r => [r.id, r.partCode, r.spec, r.unit, r.supplier, r.unitPrice]));
  console.log('fast Enter', JSON.stringify(got), 'changes', await page.evaluate(() => window.__rowsChanges), 'fillRow', await page.evaluate(() => window.__fillRowCalls));
  // Tab で横へ: 部品 → 規格(読み取り専用) → 単位 …
  await (await cellLocator(page, 'r6', 'partCode')).click();
  await page.keyboard.type('p-000777', { delay: 0 });
  await page.keyboard.press('Tab');
  const active1 = await page.evaluate(() => document.querySelector('.ssg-body-cell[aria-selected=true], [data-ssg-active]')?.getAttribute('data-ssg-col-key'));
  await page.keyboard.press('Tab'); // 規格 → 単位
  await page.keyboard.type('pcs', { delay: 0 });
  await page.keyboard.press('Tab');
  await page.keyboard.type('s-0003', { delay: 0 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const r6 = await page.evaluate(() => window.__rows.find(r => r.id === 'r6'));
  console.log('tab flow r6', JSON.stringify(r6), 'active after first tab', active1);
  console.log(await shot(page, '04-fast-after'));
  console.log('elapsed', Date.now() - t0);
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
