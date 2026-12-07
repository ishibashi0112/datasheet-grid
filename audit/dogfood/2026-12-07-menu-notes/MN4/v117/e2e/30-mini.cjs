const { chromium } = require('playwright');
const BASE = 'http://localhost:5784/';
const cell = (page, rowKey, col) => page.evaluate(([r, c]) => { const el = document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, [String(rowKey), col]);
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await context.grantPermissions(['clipboard-write'], { origin: 'http://localhost:5784' });
  const page = await context.newPage();
  const logs = []; page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.text()); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(BASE + 'mini.html');
  await page.waitForSelector('[role="grid"]');
  // F1: 読めないクリップボード → 案内 → Ctrl+V
  let c = await cell(page, 2, 'name');
  await page.mouse.click(c.x, c.y); // アクティブセル = 品名 2 行目
  await page.evaluate(() => navigator.clipboard.writeText('貼った'));
  c = await cell(page, 8, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.getByRole('menuitem', { name: '貼り付け', exact: true }).click();
  await page.waitForTimeout(300);
  console.log('F1 案内:', await page.evaluate(() => document.querySelector('.ssg-grid-notice')?.textContent));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  console.log('   Ctrl+V の後 row2.name =', await page.evaluate(() => window.__mini.getRows()[1].name), ' row8.name =', await page.evaluate(() => window.__mini.getRows()[7].name));
  await page.keyboard.press('Control+z');
  // F2: メモの画面を開いたまま並べ替え(applyState)
  await page.evaluate(() => window.__mini.ref.current.openCellNote(6, 1));
  await page.waitForTimeout(300);
  await page.keyboard.type('row7 note');
  const before = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]').getBoundingClientRect(); return Math.round(d.y); });
  await page.evaluate(() => window.__mini.ref.current.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { y: Math.round(d.getBoundingClientRect().y), label: d.getAttribute('aria-label') } : null; });
  console.log('F2 clientSide 並べ替えの前 y', before, '後', JSON.stringify(after), ' view 6 は key', await page.evaluate(() => window.__mini.ref.current.getRowKey(6)), ' key 7 は view', await page.evaluate(() => window.__mini.ref.current.getViewRowIndex(7)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/30-mini-sort.png' });
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('   保存したメモ:', JSON.stringify(await page.evaluate(() => window.__mini.getNotes())));
  // 絞り込み
  await page.evaluate(() => window.__mini.ref.current.applyState({ sort: [] }));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__mini.ref.current.openCellNote(6, 2));
  await page.waitForTimeout(300);
  await page.keyboard.type('qty note');
  await page.evaluate(() => window.__mini.ref.current.applyState({ filters: { globalText: '', columnFilters: { qty: { kind: 'number', raw: '>100', parsed: { mode: 'comparison', operator: '>', value: 100 } } } } }));
  await page.waitForTimeout(500);
  console.log('F2b 絞り込みで行が消える: dialog', JSON.stringify(await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { y: Math.round(d.getBoundingClientRect().y), label: d.getAttribute('aria-label'), text: d.querySelector('textarea').value } : null; })), ' view 6 key', await page.evaluate(() => window.__mini.ref.current.getRowKey(6)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/30-mini-filter.png' });
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('   保存したメモ:', JSON.stringify(await page.evaluate(() => window.__mini.getNotes())));
  // 読み取り専用の列のメニュー
  await page.evaluate(() => window.__mini.ref.current.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(300);
  c = await cell(page, 3, 'code');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('R 読み取り専用の列のメニュー:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent + (e.getAttribute('aria-disabled') === 'true' ? '(押せない)' : '')))));
  // 文字のキー
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__mini.setNotes([{ rowKey: '4', columnKey: 'name', text: '文字のキー' }]));
  await page.waitForTimeout(300);
  console.log('K 文字のキー "4":', await page.evaluate(() => document.querySelector('[role="row"][data-row-key="4"] [data-ssg-col-key="name"]').className));
  console.log(logs.join('\n'));
  await browser.close();
})();
