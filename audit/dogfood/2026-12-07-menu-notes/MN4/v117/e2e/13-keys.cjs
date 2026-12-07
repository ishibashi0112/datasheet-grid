const { open, cellCenter, waitLoaded, menuItems } = require('./lib.cjs');
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}${a.getAttribute('role') ? '[' + a.getAttribute('role') + ']' : ''} "${(a.textContent || '').trim().slice(0, 20)}"` : null; });
const menuBox = (page) => page.evaluate(() => { const m = document.querySelector('[role="menu"]'); if (!m) return null; const r = m.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; });
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  const c = await cellCenter(page, 4, 'name');
  await page.mouse.click(c.x, c.y);
  // キーボードで範囲を選ぶ
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  console.log('sel:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getSelection())));
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  console.log('1 Shift+F10 menu:', JSON.stringify(await menuItems(page)), 'box', JSON.stringify(await menuBox(page)), 'cell', JSON.stringify({ left: Math.round(c.left), bottom: Math.round(c.bottom) }), 'focus', await focused(page));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/13-shiftf10.png' });
  const seq = [];
  for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'End', 'ArrowDown', 'Home', 'ArrowUp']) { await page.keyboard.press(k); seq.push(`${k}→${await focused(page)}`); }
  console.log('2 移動:', seq.join(' | '));
  // 頭文字(日本語の項目なので効かない想定)/ アルファベット
  await page.keyboard.press('Home');
  await page.keyboard.press('k'); console.log('3 頭文字 k →', await focused(page));
  // Enter でコピー
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowDown');
  console.log('   ', await focused(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('4 Enter(コピー) clip:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())), 'menu open?', !!(await menuBox(page)), 'focus', await focused(page));
  // Esc で閉じてフォーカスが戻るか
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('5 Esc 後 focus:', await focused(page), 'active', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  await page.keyboard.press('ArrowDown');
  console.log('   ↓ で active', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  // ContextMenu キー
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(300);
  console.log('6 ContextMenu キー menu:', JSON.stringify(await menuItems(page)));
  // メモの項目を Enter → メモの画面 → 打つ → Ctrl+Enter → 表に戻る
  for (let i = 0; i < 10; i++) { const f = await focused(page); if (f.includes('メモを追加')) break; await page.keyboard.press('ArrowDown'); }
  console.log('   focus:', await focused(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('7 メモの画面 focus:', await focused(page), await page.evaluate(() => document.querySelector('[role="dialog"]')?.getAttribute('aria-label')));
  await page.keyboard.type('keyboard note');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('   保存後 focus:', await focused(page), 'active', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  await page.keyboard.press('ArrowRight');
  console.log('   → で active', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  // Tab でメニューを閉じる
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('8 Tab 後 menu?', !!(await menuBox(page)), 'focus', await focused(page));
  // 自分の項目(顧客の詳細)を Enter
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  await page.keyboard.press('End');
  console.log('9 End:', await focused(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('   詳細:', await page.evaluate(() => document.querySelector('[data-testid="detail"] h2')?.textContent), 'focus', await focused(page));
  // 右端の列で Shift+F10
  await page.evaluate(() => { const g = window.__app.gridRef.current; g.selectCell(3, g.getColIndex('memo'), { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(400);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  console.log('10 右端の列 Shift+F10 box', JSON.stringify(await menuBox(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/13-rightedge.png' });
  await page.keyboard.press('Escape');
  // 下の方の行で
  await page.evaluate(() => { const g = window.__app.gridRef.current; g.selectCell(16, 1, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(400);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  console.log('11 下の行 Shift+F10 box', JSON.stringify(await menuBox(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/13-bottom.png' });
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
