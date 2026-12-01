const { open, shot, clickCell, dblCell, sleep, listState, rows, changeCount, ime, cellSel } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const bar = () => page.locator('.ssg-bar--bottom').textContent().then((t) => t.match(/セル\s*(\S+)/)?.[1]);
  const focusInfo = () => page.evaluate(() => { const a = document.activeElement; return a.tagName + (a.getAttribute('role') ? '[' + a.getAttribute('role') + ']' : '') + (a.hasAttribute('data-ssg-ime-input') ? '[ime-input]' : ''); });
  // 3) F2 で空のセルを開いて何も打たずに Tab
  await clickCell(page, 0, 'customer');
  await page.keyboard.press('F2');
  await page.keyboard.press('Tab');
  await sleep(150);
  console.log('3) F2+Tab empty → customer', (await rows(page))[0].customer, 'active', await bar(), 'changes', await changeCount(page));
  // 4) 一致なしで Tab / Enter
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('zzzz');
  await page.keyboard.press('Enter');
  await sleep(150);
  console.log('4) nomatch Enter → open?', JSON.stringify(await listState(page)).slice(0, 120), 'active', await bar());
  await page.keyboard.press('Tab');
  await sleep(150);
  console.log('4) nomatch Tab → open?', JSON.stringify(await listState(page)).slice(0, 120), 'active', await bar(), 'value', (await rows(page))[0].customer);
  await page.keyboard.press('Escape');
  await sleep(100);
  // 5) 開いたまま別のセルをクリック
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('C-001');
  await sleep(100);
  await clickCell(page, 3, 'note');
  await sleep(200);
  console.log('5) click other cell → value', (await rows(page))[0].customer, 'active', await bar(), 'focus', await focusInfo(), 'list', JSON.stringify(await listState(page)).slice(0, 40));
  // 5b) 開いたまま一覧の外・グリッドの中の列見出しをクリック
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('C-001');
  const hdr = await page.locator('[aria-label="受注明細"] [role="columnheader"]').filter({ hasText: '品名' }).first().boundingBox();
  await page.mouse.click(hdr.x + 20, hdr.y + 10);
  await sleep(200);
  console.log('5b) click header → value', (await rows(page))[0].customer, 'active', await bar(), 'list', JSON.stringify(await listState(page)).slice(0, 40));
  await page.keyboard.press('Escape');
  // 6) allowFreeText: 全部消して Enter
  await clickCell(page, 1, 'staff');
  await page.keyboard.press('F2');
  await page.keyboard.type('yamada');
  await page.keyboard.press('Enter');
  await sleep(100);
  await clickCell(page, 1, 'staff');
  await page.keyboard.press('F2');
  await sleep(100);
  console.log('6) F2 on free text', JSON.stringify(await listState(page)).slice(0, 200));
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await sleep(150);
  console.log('6) cleared → staff', JSON.stringify((await rows(page))[1].staff));
  // 7) allowFreeText F2 on candidate value, Enter without typing
  await clickCell(page, 2, 'staff');
  await page.keyboard.type('2');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await sleep(100);
  console.log('7) staff ↓↓ Enter', JSON.stringify((await rows(page))[2].staff));
  await clickCell(page, 2, 'staff');
  await page.keyboard.press('F2');
  await sleep(150);
  console.log('7) F2 on cand value', JSON.stringify(await listState(page)).slice(0, 260));
  const c0 = await changeCount(page);
  await page.keyboard.press('Enter');
  await sleep(100);
  console.log('7) Enter no type → changes +', (await changeCount(page)) - c0);
  // 8) ↓ で候補へ入った後に打つと
  await clickCell(page, 3, 'staff');
  await page.keyboard.type('2');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.type('x');
  await sleep(100);
  console.log('8) after ↓ then type', JSON.stringify(await listState(page)).slice(0, 200));
  await page.keyboard.press('Escape');
  // 9) ホバーでハイライト → Enter
  await clickCell(page, 4, 'customer');
  await page.keyboard.type('C-00');
  await sleep(150);
  const o = await page.locator('[role="option"]').nth(3).boundingBox();
  await page.mouse.move(o.x + 20, o.y + 10);
  await sleep(100);
  console.log('9) hover', JSON.stringify(await listState(page)).slice(0, 160));
  await page.keyboard.press('Enter');
  await sleep(100);
  console.log('9) Enter after hover →', (await rows(page))[4].customer);
  // 10) 一覧の中をホイールでスクロール
  await clickCell(page, 5, 'customer');
  await page.keyboard.press('F2');
  await sleep(150);
  const lb = await page.locator('[role="listbox"]').boundingBox();
  const gridScrollBefore = await page.evaluate(() => window.__s1.handle().getScrollPosition());
  await page.mouse.move(lb.x + 50, lb.y + 50);
  await page.mouse.wheel(0, 600);
  await sleep(300);
  console.log('10) list wheel', JSON.stringify(await listState(page)).slice(0, 200), 'grid scroll', JSON.stringify(gridScrollBefore), JSON.stringify(await page.evaluate(() => window.__s1.handle().getScrollPosition())));
  // 11) PageDown / End / Home
  await page.keyboard.press('PageDown');
  const a1 = (await listState(page)).activeText;
  await page.keyboard.press('PageDown');
  const a2 = (await listState(page)).activeText;
  await page.keyboard.press('End');
  const st = await page.evaluate(() => { const c = document.querySelector('[role="combobox"]'); return [c.selectionStart, c.selectionEnd]; });
  const a3 = (await listState(page)).activeText;
  await page.keyboard.press('ArrowUp');
  const a4 = (await listState(page)).activeText;
  console.log('11) PageDown', a1, '| PageDown', a2, '| End(caret)', JSON.stringify(st), a3, '| ↑', a4);
  await shot(page, '29-pagedown');
  await page.keyboard.press('Escape');
  // 12) Ctrl+Z を編集中に
  await clickCell(page, 6, 'customer');
  await page.keyboard.type('C-0003');
  await page.keyboard.press('Control+z');
  await sleep(100);
  console.log('12) Ctrl+Z while editing', JSON.stringify(await listState(page)).slice(0, 120), 'rows4', (await rows(page))[4].customer);
  await page.keyboard.press('Escape');
  // 13) IME 変換中の Enter(模擬)
  await clickCell(page, 7, 'customer');
  await page.keyboard.press('F2');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'こうべ', selectionStart: 3, selectionEnd: 3 });
  await sleep(100);
  await page.keyboard.press('Enter');
  await sleep(200);
  console.log('13) Enter during composition', JSON.stringify(await listState(page)).slice(0, 160), 'value', (await rows(page))[7].customer);
  console.log(logs.join('\n'));
  await browser.close();
})();
