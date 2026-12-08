process.env.BASE = 'http://localhost:5783/app/dist/index.html';
const { open, rclick, menuItems, closeMenu } = require('./lib.cjs');
const ids = (page) => page.evaluate(() => window.__mn3.rows().map((r) => r.id));
(async () => {
  const { browser, page } = await open('rows=2000&failRate=0&rowGroup=1');
  const cols = await page.evaluate(() => [...document.querySelectorAll('[role=columnheader]')].map((h) => h.textContent.trim()).slice(0, 9));
  console.log('headers', JSON.stringify(cols), 'colIndex memo', await page.evaluate(() => window.__mn3.grid().getColIndex('memo')));
  const mc = await page.evaluate(() => window.__mn3.grid().getColIndex('memo'));
  // 範囲: グループ行(0)〜T000003(3)
  await page.evaluate((c) => window.__mn3.grid().selectRange({ start: { row: 0, col: c }, end: { row: 3, col: c } }), mc);
  await page.waitForTimeout(200);
  await rclick(page, 'T000002', 'memo');
  const m = await menuItems(page);
  console.log('range incl group row:', JSON.stringify(m.items));
  const before = await ids(page);
  const del = m.items.find((t) => t.includes('行を削除')).replace(' {danger}', '');
  await page.getByRole('menuitem', { name: del, exact: true }).click();
  await page.waitForTimeout(400);
  const after = await ids(page);
  console.log('deleted', JSON.stringify(before.filter((k) => !after.includes(k))));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  // 内容を消す(グループ行を含む範囲)
  await page.evaluate((c) => window.__mn3.grid().selectRange({ start: { row: 0, col: c }, end: { row: 3, col: c } }), mc);
  await rclick(page, 'T000002', 'memo');
  await page.getByRole('menuitem', { name: '内容を消す' }).click();
  await page.waitForTimeout(400);
  console.log('after clear', JSON.stringify(await page.evaluate(() => window.__mn3.rows().slice(0, 4).map((r) => r.id + ':' + r.memo))));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  // 2 つのグループにまたがる範囲(営業部の最後〜経理部の最初)
  const gi = await page.evaluate(() => { const g = window.__mn3.grid(); const out = []; for (let i = 395; i < 410; i++) out.push(i + ':' + g.getRowKey(i)); return out; });
  console.log('view 395..410', JSON.stringify(gi));
  await page.evaluate((c) => { const g = window.__mn3.grid(); g.scrollToRow(398, { align: 'center' }); g.selectRange({ start: { row: 399, col: c }, end: { row: 402, col: c } }); }, mc);
  await page.waitForTimeout(400);
  const k = await page.evaluate(() => window.__mn3.grid().getRowKey(399));
  await rclick(page, k, 'memo');
  const m2 = await menuItems(page);
  console.log('range across groups:', JSON.stringify(m2.items.slice(4, 6)));
  const b2 = await ids(page);
  await page.getByRole('menuitem', { name: m2.items.find((t) => t.includes('行を削除')).replace(' {danger}', ''), exact: true }).click();
  await page.waitForTimeout(400);
  const a2 = await ids(page);
  console.log('deleted across groups', JSON.stringify(b2.filter((x) => !a2.includes(x))));
  await browser.close();
})();
