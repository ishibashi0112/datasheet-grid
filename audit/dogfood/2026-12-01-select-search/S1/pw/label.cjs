// clipboard: 'label' の得意先の列 + 入力欄の中のキー
const { open, clickCell, sleep, listState, rows, cellSel, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?label=1' });
  const clipRead = () => page.evaluate(() => navigator.clipboard.readText());
  const clipWrite = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t);
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('C-0005');
  await page.keyboard.press('Enter');
  await sleep(100);
  await clickCell(page, 0, 'customer');
  await page.keyboard.press('Control+c'); await sleep(100);
  console.log('label copy →', JSON.stringify(await clipRead()));
  const pastes = ['有限会社神戸商事', ' 有限会社神戸商事 ', 'C-0007', 'ゆうげんがいしゃこうべしょうじ', '有限会社　神戸商事', '神戸商事'];
  for (let i = 0; i < pastes.length; i++) {
    await clipWrite(pastes[i]);
    await clickCell(page, i + 1, 'customer');
    await page.keyboard.press('Control+v'); await sleep(150);
    const r = await rows(page);
    console.log('paste', JSON.stringify(pastes[i]), '→', JSON.stringify(r[i + 1].customer));
  }
  // フィルハンドルで label 列
  // 入力欄の中のキー: ← → で caret が動くか(グリッドが動かないか)
  await clickCell(page, 10, 'customer');
  await page.keyboard.type('C-01');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  const st = await page.evaluate(() => { const c = document.querySelector('[role="combobox"]'); return c ? [c.value, c.selectionStart] : null; });
  console.log('ArrowLeft in input', JSON.stringify(st), 'editor open', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor')));
  await page.keyboard.type('X');
  console.log('typed X at caret', JSON.stringify(await page.evaluate(() => document.querySelector('[role="combobox"]')?.value)));
  await page.keyboard.press('Escape');
  // Alt+↓ on the search cell (not editing)
  await clickCell(page, 10, 'customer');
  await page.keyboard.press('Alt+ArrowDown');
  await sleep(200);
  console.log('Alt+↓ →', await page.evaluate(() => ({ menu: !!document.querySelector('[role="menu"]'), editor: !!document.querySelector('.ssg-cell-editor') })));
  await page.keyboard.press('Escape');
  // Alt+↓ inside the editor
  await page.keyboard.press('F2');
  await page.keyboard.press('Alt+ArrowDown');
  await sleep(200);
  console.log('Alt+↓ in editor →', JSON.stringify(await listState(page)).slice(0, 120));
  console.log(logs.join('\n'));
  await browser.close();
})();
