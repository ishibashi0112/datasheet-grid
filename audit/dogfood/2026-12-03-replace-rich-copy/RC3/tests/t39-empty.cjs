const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000');
  for (const [q, label] of [['(株)', 'part'], ['ベトナム', 'whole text'], ['セット', 'whole select']]) {
    await page.goto('http://localhost:5663/?rows=2000'); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
    await L.openReplace(page, q, '');
    const dis = await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).isDisabled();
    if (dis) { console.log(label, 'disabled with empty replacement'); continue; }
    const r = await L.clickReplaceAll(page);
    const d = await L.diffRows(page);
    console.log(label, r.msg, d.n, d.cells.slice(0, 2).map((c) => `${c.k}: ${JSON.stringify(c.from)} -> ${JSON.stringify(c.to)}`).join(' ; '));
  }
  await browser.close();
})();
