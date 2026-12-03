// 列の種類ごとの置換(飛ばすセルと知らせ)
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/?rows=2000';
const cases = [
  ['office', 'stationery', 'category'],
  ['新規', '販売中', 'status'],
  ['1,4', '9,9', 'price'],
  ['P-0000', 'X-0000', 'code'],
  ['2026-01', '2025-01', 'updatedAt'],
  ['ベトナム', '越南', 'origin'],
];
(async () => {
  const { browser, page, logs } = await L.open(url);
  for (const [q, r, key] of cases) {
    await page.goto(url); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
    await L.openReplace(page, q, r);
    const count = await page.locator('.ssg-find-bar-count').textContent();
    if (await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).isDisabled()) { console.log(`[${q} -> ${r}] count=${count} (すべて置換は押せない)`); continue; }
    const res = await L.clickReplaceAll(page);
    await page.waitForTimeout(400);
    const d = await L.diffRows(page);
    const keys = {}; for (const c of d.cells) keys[c.k] = (keys[c.k] ?? 0) + 1;
    const sample = d.cells.slice(0, 2).map((c) => `${c.k}: ${JSON.stringify(c.from)} -> ${JSON.stringify(c.to)}`);
    const after = await page.locator('.ssg-find-bar-count').textContent();
    console.log(`[${q} -> ${r}] count=${count} msg="${res.msg}" after=${after} changed=${d.n} ${JSON.stringify(keys)} ${sample.join(' ; ')}`);
    if (q === 'セット' && r === '組') await L.shot(page, '12-skip-message');
  }
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
