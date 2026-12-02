// Excel からの 10 行(CRLF・末尾の改行・全角の数字・3 桁区切り)を入力行の品番の列へ貼る / 品名の列へ貼る
const { open, changes, rowsLen } = require('./lib.cjs');
const q = process.argv[2] || '?rows=50';
(async () => {
  const lines = [];
  for (let i = 1; i <= 10; i++) lines.push([`XL-${100 + i}`, `エクセル品 ${i}`, i === 3 ? '１２' : String(i), i === 4 ? '1,200' : String(i * 100), '', i % 2 ? '部品' : '製品', `2027/1/${i}`].join('\t'));
  const tsv = lines.join('\r\n') + '\r\n';
  for (const [label, col] of [['code col', 0], ['name col', 1]]) {
    const { browser, page, logs } = await open(q);
    await page.click('#btn-add');
    for (let i = 0; i < col; i++) await page.keyboard.press('ArrowRight');
    await page.evaluate((t) => navigator.clipboard.writeText(t), col === 1 ? lines.map((l) => l.split('\t').slice(1).join('\t')).join('\r\n') + '\r\n' : tsv);
    await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
    const c = await changes(page);
    const last = await page.evaluate(() => window.__e5.rows().slice(-11).map((r) => [r.code, r.name, r.qty, r.unitPrice, r.category, r.dueDate]));
    console.log(label, 'rows', await rowsLen(page), 'added', c.addedCount, 'calls', await page.evaluate(() => window.__e5.createRowCalls()));
    console.log(last.map((r) => JSON.stringify(r)).join('\n'));
    console.log('active', JSON.stringify(await page.evaluate(() => window.__e5.grid().getActiveCell())), 'sel', JSON.stringify(await page.evaluate(() => window.__e5.grid().getSelection())), 'invalid', await page.evaluate(() => window.__e5.grid().getInvalidCells().length));
    await page.screenshot({ path: `shots/t17-${col}.png` });
    await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
    console.log('undo: rows', await rowsLen(page), 'added', (await changes(page)).addedCount);
    if (logs.length) console.log(logs.map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
    await browser.close();
  }
})();
