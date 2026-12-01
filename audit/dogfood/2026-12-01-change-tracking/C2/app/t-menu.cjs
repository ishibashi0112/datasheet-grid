const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + '?auto=0&fail=0&latency=300,300&overlay=1');
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const changes = () => ev(() => { const c = window.__c2.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.slice(0, 6).map(r => ({ k: r.rowKey, cols: r.columnKeys, row: Object.fromEntries(r.columnKeys.map(k => [k, r.row[k]])) })) }; });
  const edit = async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
  await edit('TK1-P010000', 'countQty', '10');
  await edit('TK1-P010000', 'location', 'Z-1');
  await edit('TK1-P010001', 'countQty', '20');
  // ほかの人が P010000 の実棚数を 77 に
  await ev(() => window.__c2.server.otherEdit('TK1-P010000', { countQty: 77 }));
  await page.waitForTimeout(200);
  // 右クリック
  const c = await cell(page, 'TK1-P010000', 'countQty');
  await c.click({ button: 'right' });
  await page.waitForTimeout(300);
  const items = await ev(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"], [role="menu"] [role="separator"]')].map(e => e.getAttribute('role') + ':' + e.textContent));
  out('menu items', items);
  await page.screenshot({ path: SHOTS + 'menu-1.png', clip: { x: 0, y: 130, width: 1000, height: 400 } });
  await page.getByRole('menuitem', { name: /サーバーの値にする/ }).click();
  await page.waitForTimeout(300);
  out('after use-server:', await c.textContent(), JSON.stringify(await changes()));
  out(await checkMarks(page, 'use server'));
  // 行の取り消し
  const c2 = await cell(page, 'TK1-P010000', 'location');
  await c2.click({ button: 'right' });
  await page.waitForTimeout(300);
  out('menu2', await ev(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map(e => e.textContent)));
  await page.getByRole('menuitem', { name: 'このセルの変更を取り消す' }).click();
  await page.waitForTimeout(300);
  out('after row revert:', await c2.textContent(), JSON.stringify(await changes()));
  // Ctrl+Z で取り消しを戻す
  await (await cell(page, 'TK1-P010003', 'name')).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  out('after undo revert:', await c2.textContent(), await c.textContent(), JSON.stringify(await changes()));
  // 行番号の右クリック
  const rh = page.locator('.ssg-body-row[data-row-key="TK1-P010001"] .ssg-row-header-cell').first();
  await rh.click({ button: 'right' });
  await page.waitForTimeout(300);
  out('rowheader menu', await ev(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map(e => e.textContent)));
  await page.keyboard.press('Escape');
  // 範囲を選んで右クリック
  const a = await cell(page, 'TK1-P010000', 'location');
  const b = await cell(page, 'TK1-P010003', 'countQty');
  await a.click();
  await b.click({ modifiers: ['Shift'] });
  await b.click({ button: 'right' });
  await page.waitForTimeout(300);
  out('range menu', await ev(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map(e => e.textContent)));
  await page.getByRole('menuitem', { name: '選択範囲の変更を取り消す' }).click();
  await page.waitForTimeout(300);
  out('after range revert:', JSON.stringify(await changes()));
  out(await checkMarks(page, 'range revert'));
  // グループの開閉
  await edit('TK1-P010004', 'countQty', '1');
  await page.locator('.ssg-group-toggle').first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + 'group-collapsed.png', clip: { x: 0, y: 130, width: 1500, height: 300 } });
  out('collapsed', await checkMarks(page, 'collapsed'));
  const grpHtml = await ev(() => document.querySelector('.ssg-body-row[data-ssg-group-row]')?.outerHTML.slice(0, 600));
  out('group row html', grpHtml);
  await page.locator('.ssg-group-toggle').first().click();
  await page.waitForTimeout(300);
  out('expanded', await checkMarks(page, 'expanded'));
  out('logs', logs.join('\n'));
  await browser.close();
})();
