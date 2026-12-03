const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const k = '2026-11-01-E1002';
  const hl = () => page.evaluate(() => {
    const lb = document.querySelector('[role="listbox"]');
    if (!lb) return null;
    const h = lb.querySelector('.ssg-select-editor-option--highlighted');
    const input = document.querySelector('.ssg-cell-editor input');
    return { hl: h && h.textContent, ad: input && input.getAttribute('aria-activedescendant'), hid: h && h.id, inputVal: input && input.value, scrollTop: lb.scrollTop };
  });
  // --- 休憩 list
  await clickCell(page, k, 'rest');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('list open: ' + JSON.stringify(await hl()));
  await page.keyboard.press('ArrowDown');
  out.push('Down: ' + JSON.stringify(await hl()));
  await page.keyboard.press('ArrowDown');
  out.push('Down2: ' + JSON.stringify(await hl()));
  await page.keyboard.press('ArrowUp');
  out.push('Up: ' + JSON.stringify(await hl()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('Enter -> rest=' + JSON.stringify(await rowVal(page, k, 'rest')) + ' editorOpen=' + (await editorState(page)).open);
  // click item
  await clickCell(page, k, 'rest');
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  await page.locator('[role="listbox"] [role="option"]', { hasText: '00:30' }).click();
  await page.waitForTimeout(200);
  out.push('click 00:30 -> rest=' + JSON.stringify(await rowVal(page, k, 'rest')) + ' editorOpen=' + (await editorState(page)).open);
  // type in list editor
  await clickCell(page, k, 'rest');
  await page.keyboard.type('45');
  await page.waitForTimeout(200);
  out.push('typed 45 in list: ' + JSON.stringify(await hl()));
  await shot(page, 'rest-list-typed45');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const st45 = await editorState(page);
  out.push('Enter after 45 -> rest=' + JSON.stringify(await rowVal(page, k, 'rest')) + ' editorOpen=' + st45.open + ' msgs=' + JSON.stringify(st45.msgs));
  if (st45.open) await page.keyboard.press('Escape');
  // type 130 -> 01:30
  await clickCell(page, k, 'rest');
  await page.keyboard.type('130');
  await page.waitForTimeout(150);
  out.push('typed 130: ' + JSON.stringify(await hl()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  out.push('Enter after 130 -> rest=' + JSON.stringify(await rowVal(page, k, 'rest')));
  // typed 1:15 (not on step) -> list?
  await clickCell(page, k, 'rest');
  await page.keyboard.type('115');
  await page.waitForTimeout(150);
  out.push('typed 115: ' + JSON.stringify(await hl()));
  await page.keyboard.press('ArrowDown');
  out.push('typed 115 then Down: ' + JSON.stringify(await hl()));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  out.push('Enter -> rest=' + JSON.stringify(await rowVal(page, k, 'rest')));
  // empty rest cell in a work row => near now
  await page.evaluate(([k]) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === k ? { ...r, rest: null } : r), { undoable: false }), [k]);
  await page.waitForTimeout(150);
  await clickCell(page, k, 'rest');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('empty rest open: ' + JSON.stringify(await hl()) + ' now=' + new Date().toTimeString().slice(0,5));
  await shot(page, 'rest-list-empty');
  await page.keyboard.press('ArrowDown');
  out.push('empty Down: ' + JSON.stringify(await hl()));
  await page.keyboard.press('Escape');
  // Home/End/PageDown in list
  await clickCell(page, k, 'rest');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press('PageDown');
  out.push('PageDown: ' + JSON.stringify(await hl()));
  await page.keyboard.press('End');
  out.push('End: ' + JSON.stringify(await hl()));
  await page.keyboard.press('Home');
  out.push('Home: ' + JSON.stringify(await hl()));
  await page.keyboard.press('Escape');
  out.push('after esc rest=' + JSON.stringify(await rowVal(page, k, 'rest')));
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
