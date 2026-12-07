const { open, cellCenter, waitLoaded, menuItems, clickMenu, sleep } = require('./lib.cjs');
const changes = (page) => page.evaluate(() => window.__app.noteChangeLog.map((e) => ({ ...e.change, nextLength: e.nextLength })));
const noteAt = (page, rowKey, col) => page.evaluate(([r, c]) => window.__app.getNotes().find((n) => String(n.rowKey) === r && n.columnKey === c) ?? null, [String(rowKey), col]);
const dialogInfo = (page) => page.evaluate(() => {
  const d = document.querySelector('[role="dialog"]');
  if (!d) return null;
  const r = d.getBoundingClientRect();
  const ta = d.querySelector('textarea');
  return {
    name: d.getAttribute('aria-label') || (d.getAttribute('aria-labelledby') && document.getElementById(d.getAttribute('aria-labelledby'))?.textContent),
    box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    text: ta?.value, readOnly: ta?.readOnly, focusIsTextarea: document.activeElement === ta,
    buttons: [...d.querySelectorAll('button')].map((b) => `${b.textContent.trim()}${b.disabled ? '(disabled)' : ''}`),
    html: d.outerHTML.slice(0, 600),
  };
});
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // 1) メニューから追加
  let c = await cellCenter(page, 1, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, 'メモを追加');
  await page.waitForTimeout(500);
  const d1 = await dialogInfo(page);
  console.log('1 dialog:', JSON.stringify(d1), ' cell box:', JSON.stringify({ right: Math.round(c.right), top: Math.round(c.top) }));
  await page.keyboard.type('初回の打ち合わせ');
  await page.keyboard.press('Enter');
  await page.keyboard.type('次回は 12/10');
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/07-note-add.png' });
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('   保存後 dialog?', !!(await dialogInfo(page)), ' note:', JSON.stringify(await noteAt(page, 1, 'name')), ' focus:', await page.evaluate(() => document.activeElement?.className), ' active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  console.log('   has-note class:', await page.evaluate(() => document.querySelector('[role="row"][data-row-key="1"] [data-ssg-col-key="name"]').className), ' aria-description:', await page.evaluate(() => document.querySelector('[role="row"][data-row-key="1"] [data-ssg-col-key="name"]').getAttribute('aria-description')));
  // ツールチップ
  c = await cellCenter(page, 1, 'name');
  await page.mouse.move(c.x, c.y);
  await page.waitForTimeout(1200);
  console.log('   tooltip:', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-tooltip')?.textContent)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/07-note-tooltip.png' });
  // 2) Shift+F2 で編集、外を押して保存
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  console.log('2 Shift+F2 dialog text:', JSON.stringify((await dialogInfo(page))?.text));
  await page.keyboard.press('End');
  await page.keyboard.type('(追記)');
  await page.mouse.click(700, 600); // 表の別のセル
  await page.waitForTimeout(300);
  console.log('   外を押した後 dialog?', !!(await dialogInfo(page)), ' note:', JSON.stringify((await noteAt(page, 1, 'name'))?.text), ' active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  // 3) Esc でやめる
  c = await cellCenter(page, 1, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('消える文');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('3 Esc の後 dialog?', !!(await dialogInfo(page)), ' note:', JSON.stringify((await noteAt(page, 1, 'name'))?.text), ' focus:', await page.evaluate(() => document.activeElement?.className), ' 件数', (await changes(page)).length);
  // 4) 同じ文のまま閉じる
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('4 同じ文 Ctrl+Enter 件数', (await changes(page)).length);
  // 5) 見るだけ
  c = await cellCenter(page, 3, 'creditLimit');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, 'メモを見る');
  await page.waitForTimeout(400);
  console.log('5 見るだけ:', JSON.stringify(await dialogInfo(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/07-note-readonly.png' });
  await page.keyboard.type('x');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('   打って Ctrl+Enter 後 dialog?', !!(await dialogInfo(page)), ' note:', JSON.stringify(await noteAt(page, 3, 'creditLimit')));
  await page.keyboard.press('Escape');
  // 6) メニューから削除
  c = await cellCenter(page, 2, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, 'メモを削除');
  await page.waitForTimeout(400);
  console.log('6 削除: note', JSON.stringify(await noteAt(page, 2, 'name')), ' last change', JSON.stringify((await changes(page)).at(-1)));
  // 7) 空にして保存
  c = await cellCenter(page, 1, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('7 空で保存: note', JSON.stringify(await noteAt(page, 1, 'name')), ' last change', JSON.stringify((await changes(page)).at(-1)));
  // 8) 列の cellNote と並ぶ(13 creditLimit = 0)
  c = await cellCenter(page, 13, 'creditLimit');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  console.log('8 cellNote のセルのメニュー:', JSON.stringify(await menuItems(page)));
  await clickMenu(page, 'メモを追加');
  await page.waitForTimeout(300);
  console.log('   dialog text:', JSON.stringify((await dialogInfo(page))?.text));
  await page.keyboard.type('来月に再審査');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  await page.mouse.move(c.x, c.y);
  await page.waitForTimeout(1200);
  console.log('   tooltip:', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-tooltip')?.textContent)), 'aria-description:', await page.evaluate(() => document.querySelector('[role="row"][data-row-key="13"] [data-ssg-col-key="creditLimit"]').getAttribute('aria-description')));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/07-note-both.png' });
  console.log('changes:', JSON.stringify(await changes(page), null, 0));
  console.log('server saves:', JSON.stringify(await page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'saveNote').map((e) => [e.change.type, e.change.rowKey, e.change.columnKey, e.result]))));
  console.log(logs.join('\n'));
  await browser.close();
})();
