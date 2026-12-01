const { open, shot, clickCell, cellText, imeType, visibleOption } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const st = () => page.evaluate(() => { const a = document.activeElement; const p = document.querySelector('.ssg-select-editor-popover'); return { act: `${a?.className?.toString().slice(0, 40)} role=${a?.getAttribute('role')} val=${a?.value}`, sel: [a?.selectionStart, a?.selectionEnd], pop: p ? p.getBoundingClientRect().toJSON() : null, opts: document.querySelectorAll('[role=option]').length, size: document.querySelector('[role=option]')?.getAttribute('aria-setsize'), msg: document.querySelector('.message')?.textContent }; });
  // 「設備を入力」: アクティブセルなし → 0 行目
  await page.click('text=設備を入力');
  await page.waitForTimeout(400);
  console.log('設備を入力 (no active)', await st());
  await shot(page, '16-startEditing');
  await page.keyboard.type('EV-00', { delay: 30 });
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('row1 eq', await cellText(page, 'IN-00001', 'equipmentId'), await cellText(page, 'IN-00001', 'location'));
  // 「行を追加」→ 新しい行の設備
  await page.click('text=行を追加');
  await page.waitForTimeout(500);
  console.log('行を追加', await st());
  await shot(page, '16b-addRow');
  await imeType(page, cdp, 'ぼいらー', 'ボイラー');
  await page.waitForTimeout(300);
  console.log('typed', await st());
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  console.log('new row', await cellText(page, 'NEW-1', 'equipmentId'), await cellText(page, 'NEW-1', 'location'), await page.evaluate(() => window.__getGrid().getActiveCell()));
  // 編集中にもう一度 startEditing → false?
  await page.keyboard.press('Tab');
  await page.keyboard.type('xyz');
  const r = await page.evaluate(() => window.__getGrid().startEditing(0, 2));
  console.log('startEditing while editing →', r, await st());
  await page.keyboard.press('Escape');
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
