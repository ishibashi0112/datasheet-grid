const { open, shot, clickCell, cellText, imeType } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const row = async (k) => page.evaluate((k) => { const r = window.__getGrid().getState ? null : null; return null; }, k);
  const snap = async (k) => ({ eq: await cellText(page, k, 'equipmentId'), loc: await cellText(page, k, 'location'), res: await cellText(page, k, 'result'), next: await cellText(page, k, 'nextDate') });
  const changes = () => page.evaluate(() => window.__rowsChanges.length);
  const k = 'IN-00004';
  console.log('0', await snap(k));
  // 結果: 正常 → 要修理(search なし select、ダブルクリックで開いて ↓↓ Enter)
  await clickCell(page, k, 'result', { dbl: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('1 result→要修理', await snap(k), 'changes', await changes());
  // 設備: IME で「しょうこうき」→ 1 件目を Enter
  await clickCell(page, k, 'equipmentId');
  await imeType(page, cdp, 'しょうこうき', 'しょうこうき');
  await page.waitForTimeout(250);
  const first = await page.evaluate(() => document.querySelector('[role=option][aria-selected=true]')?.textContent);
  console.log('   highlighted', first);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('2 eq→', await snap(k), 'changes', await changes());
  // 同じ候補を選び直す → 書かない?
  await clickCell(page, k, 'equipmentId');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('3 same again', await snap(k), 'changes', await changes());
  // 元に戻す 1 回
  await clickCell(page, 'IN-00001', 'note');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  console.log('4 undo1', await snap(k), 'changes', await changes());
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  console.log('5 undo2', await snap(k), 'changes', await changes());
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(200);
  console.log('6 redo1', await snap(k), 'changes', await changes());
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(200);
  console.log('7 redo2', await snap(k), 'changes', await changes());
  // Delete で設備を消す → fillRow は呼ばれない(設置場所は残る)
  await clickCell(page, k, 'equipmentId');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  console.log('8 Delete', await snap(k), 'changes', await changes());
  // コピー & 貼り付け(設備の列 → 別の行)
  await clickCell(page, 'IN-00002', 'equipmentId');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('9 copy text', JSON.stringify(clip));
  await clickCell(page, k, 'equipmentId');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  console.log('10 paste', await snap(k), 'changes', await changes());
  // 名前を貼る(clipboard: 'label' なし)
  await page.evaluate(() => navigator.clipboard.writeText('昇降機 EV-001'));
  await clickCell(page, k, 'equipmentId');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  console.log('11 paste label', await snap(k), 'changes', await changes());
  // 最後の onRowsChange の該当行
  console.log('row raw', await page.evaluate((k) => JSON.stringify(window.__rowsChanges.at(-1).find(r => r.id === k)), k));
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
