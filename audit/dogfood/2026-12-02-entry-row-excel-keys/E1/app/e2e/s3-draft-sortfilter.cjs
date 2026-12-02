// 下書きの途中で並べ替え・絞り込み・保存
const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const bar = () => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' '));
  const topbar = () => page.evaluate(() => document.querySelector('.ssg-bar--top')?.innerText.replace(/\s+/g, ' '));
  const state = async (tag) => p(tag, JSON.stringify({ active: await L.active(page), nr: await L.newRowState(page), rows: (await L.rowsInfo(page)).length, editor: await L.editorOpen(page), bar: await bar(), top: await topbar() }));
  // --- 下書き中に Shift+見出しで並べ替え
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  await page.keyboard.type('C-005'); await page.waitForTimeout(400); await page.keyboard.press('Tab');
  await page.keyboard.press('Tab'); await page.keyboard.type('PIP-20'); await page.keyboard.press('Tab');
  await page.keyboard.press('Tab'); await page.keyboard.type('7'); // 数量を編集中のまま
  await state('1 draft, editing qty');
  const h = await page.locator('[role=columnheader][data-ssg-col-key="qty"] .ssg-header-label').boundingBox();
  await page.keyboard.down('Shift'); await page.mouse.click(h.x + 5, h.y + 5); await page.keyboard.up('Shift');
  await page.waitForTimeout(500);
  await state('2 after shift-click sort qty');
  p('changes', JSON.stringify(await L.changes(page)));
  await L.shot(page, '20-draft-sort');
  // 入力行は最後? 足した行は並べ替えの位置?
  const dr = await L.domRows(page);
  p('dom rows (center) tail', JSON.stringify(dr.filter((r) => r.pane === 'center').slice(-3)));
  // --- もう 1 行、下書きのまま全体フィルター
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  await state('3 focusNewRow while sorted');
  await page.keyboard.type('C-006'); await page.waitForTimeout(400); await page.keyboard.press('Tab');
  await page.keyboard.press('Tab'); await page.keyboard.type('VLV-15'); await page.keyboard.press('Tab');
  await state('4 draft2');
  await page.click('.ssg-bar-input');
  await page.waitForTimeout(200);
  await state('5 focus global filter');
  await page.keyboard.type('VLV');
  await page.waitForTimeout(600);
  await state('6 filtered VLV');
  p('changes', JSON.stringify(await L.changes(page)));
  await L.shot(page, '21-draft-filter');
  // フィルターで消える下書き: 品番 'ZZZ' の下書きを作ってから 'VLV' フィルター中に
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  await state('7 focusNewRow while filtered');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.type('ZZZ-99'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await state('8 committed row that does not match filter');
  p('changes', JSON.stringify(await L.changes(page)));
  await L.shot(page, '22-filter-commit-nomatch');
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
