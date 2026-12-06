const L = require('./lib.cjs');
const ch = (page) => page.evaluate(() => { const c = window.__app.grid().getChanges(); return `${c.rowCount} rows/${c.cellCount} cells: ` + c.rows.map((r) => `${r.rowKey}[${r.columnKeys}]`).join(' '); });
(async () => {
  const { browser, page, logs } = await L.open();
  await page.getByLabel('同じ品目を結合').check();
  await page.waitForTimeout(400);
  // INV-2 の キーボード 2 行(row 4,5)が結合しているはず
  let c = await L.showCell(page, 'INV-2026-0002-2', 'itemCode');
  console.log('item merge', c);
  await page.screenshot({ path: __dirname + '/shots/12_item_merge.png', clip: { x: 0, y: 140, width: 1100, height: 420 } });
  await page.mouse.click(c.x + 30, c.y + c.h - 5);
  await L.clearLog(page);
  await page.keyboard.type('P-013');
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('fillRow on merged item ->', JSON.stringify((await L.lastLog(page)).calls));
  console.log('   rows', await L.rowsOf(page, 'INV-2026-0002'));
  console.log('   changes', await ch(page));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('   undo once ->', await L.rowsOf(page, 'INV-2026-0002'), await ch(page));
  // 結合した品目をマウスで候補から選ぶ
  c = await L.cellBox(page, 'INV-2026-0002-2', 'itemCode');
  await page.mouse.dblclick(c.x + 30, c.y + 10);
  await page.waitForTimeout(400);
  await page.keyboard.type('もにた');
  await page.waitForTimeout(400);
  const opt = page.getByRole('option', { name: /モニター/ });
  console.log('options', await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent)));
  await L.clearLog(page);
  await opt.first().click();
  await page.waitForTimeout(400);
  console.log('mouse pick ->', JSON.stringify((await L.lastLog(page)).calls));
  // 単価を直した後、品目の結合で同じ品目を選び直す(値は同じ → fillRow を呼ばない)
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
