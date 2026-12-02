// 下書きがあるときに外から行が変わる(読み直し = applyRows asSaved / 選んだ行を消す / 保存の応答)
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const nrText = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--new')].map((r) => r.innerText.replace(/\s+/g, ' ')).join(' / '));
  await page.click('[data-testid=add]'); await page.waitForTimeout(200);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.type('DRAFT-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  p('1 draft', JSON.stringify(await L.newRowState(page)), await nrText());
  // グリッドの中のチェックボックスで行を選ぶ(下書きは?)
  await L.checkRow(page, 'o-299');
  p('2 after checkbox click', JSON.stringify(await L.newRowState(page)), 'rows', (await L.rowsInfo(page)).length);
  await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  p('3 after remove', JSON.stringify(await L.newRowState(page)), 'rows', (await L.rowsInfo(page)).length, JSON.stringify(await L.changes(page)).slice(0, 300));
  // もう一度下書き → 読み直し(ボタン = 外)
  await page.click('[data-testid=add]'); await page.waitForTimeout(200);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.type('DRAFT-2'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  // 外のボタンを押さずに、コードから読み直し(例: 定期的な取り直し)
  await page.evaluate(async () => { const rows = [...window.__server.rows.values()].map((r) => ({ ...r })); window.__app.grid().applyRows(rows, { asSaved: true }); });
  await page.waitForTimeout(400);
  p('4 after applyRows(asSaved) with draft (focus in grid)', JSON.stringify(await L.newRowState(page)), await nrText(), 'rows', (await L.rowsInfo(page)).length, JSON.stringify(await L.changes(page)).slice(0, 300));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
