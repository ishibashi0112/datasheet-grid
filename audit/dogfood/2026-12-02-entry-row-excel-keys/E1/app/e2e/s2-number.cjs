// createRow の採番: 開いて閉じただけで番号を消費しないか / Escape で捨てた後 / 下書きの途中で並べ替え・絞り込み
const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const calls = () => page.evaluate(() => window.__app.createRowCalls.slice());
  const state = async (tag) => p(tag, JSON.stringify({ active: await L.active(page), nr: await L.newRowState(page), rows: (await L.rowsInfo(page)).length, editor: await L.editorOpen(page), calls: await calls() }));
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  await state('0');
  // F2 で開いて Escape
  await page.keyboard.press('F2'); await page.waitForTimeout(200);
  await state('1 F2');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await state('2 Esc');
  // 品番へ移って F2 → 何も打たず Enter
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('F2'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await state('3 F2 Enter (empty)');
  // ダブルクリックで開いて外を押す
  await L.clickCell(page, NEW, 'productName', { clickCount: 2 }); await page.waitForTimeout(200);
  await state('4 dblclick');
  await L.clickCell(page, 'o-299', 'productName'); await page.waitForTimeout(200);
  await state('5 click other');
  // 戻って打つ → Escape(編集) → Escape(下書きを捨てる)
  await L.clickCell(page, NEW, 'productCode');
  await page.keyboard.type('XYZ'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  await state('6 draft XYZ');
  const draftHtml = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--new')].map((r) => r.innerText.replace(/\s+/g, ' ')).join(' | '));
  p('draft text', draftHtml);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await state('7 Esc discard');
  p('text after discard', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--new')].map((r) => r.innerText.replace(/\s+/g, ' ')).join(' | ')));
  // 打って Enter で行に → 番号
  await page.keyboard.press('ArrowLeft');
  await state('7b');
  await page.keyboard.type('ABC'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await state('8 committed');
  p('rows last', JSON.stringify((await L.rowsInfo(page)).last));
  // 次の行: 打って Enter
  await page.keyboard.type('DEF'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await state('9 committed 2');
  // Ctrl+Z で 1 行取り消し → 次の行の番号
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  await state('10 undo');
  await page.keyboard.type('GHI'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await state('11 committed 3');
  p('rows last', JSON.stringify((await L.rowsInfo(page)).last));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
