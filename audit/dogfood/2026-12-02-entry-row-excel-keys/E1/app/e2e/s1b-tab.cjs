const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const state = async (tag) => p(tag, JSON.stringify({ active: await L.active(page), nr: await L.newRowState(page), rows: (await L.rowsInfo(page)).length, editor: await L.editorOpen(page), geo: await L.geo(page) }));
  await page.click('[data-testid=add]');
  await page.waitForTimeout(300);
  await state('0');
  // 備考の列まで: 得意先を選んで → Tab ... 備考で ASCII を打って(エディタを開いたまま)Tab
  await page.keyboard.type('C-002'); await page.waitForTimeout(400);
  await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(60); }
  await state('1 at last col?');
  await page.keyboard.type('AM-delivery');
  await state('2 editing note');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  await state('3 after Tab in editor');
  await L.shot(page, '15-tab-in-editor');
  // 2 行目: 最後の列で編集せずに Tab
  await page.keyboard.type('C-003'); await page.waitForTimeout(400);
  await page.keyboard.press('Tab'); await page.waitForTimeout(100);
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(60); }
  await state('4 at last col (not editing)');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  await state('5 after Tab (not editing)');
  await L.shot(page, '16-tab-not-editing');
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
