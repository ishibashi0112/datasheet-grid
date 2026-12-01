const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const rowOf = (id) => g((id) => window.__app.rows().find((r) => r.id === id), id);
  const toggle = async (k) => { await page.locator(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] .ssg-tree-toggle`).click(); await page.waitForTimeout(400); };
  // 1. 末端を直して親を閉じ、Ctrl+Z
  await toggle('sales-d1-s1');
  await L.clickCell(page, 'sales-d1-s1-t5', 'headcount');
  await page.keyboard.type('77');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await toggle('sales-d1-s1');
  console.log('1 閉じた後 active', JSON.stringify(await g(() => window.__app.grid().getActiveCell())));
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(500);
  const u = await g(() => { const gr = window.__app.grid(); return { ac: gr.getActiveCell(), closed: gr.getState().closedTreeRows.includes('sales-d1-s1'), val: window.__app.rows().find((r) => r.id === 'sales-d1-s1-t5').headcount, changes: gr.getChanges().cellCount, sel: gr.getSelection() }; });
  console.log('1 閉じたまま Ctrl+Z', JSON.stringify(u));
  await L.check(page, '1 undo の後');
  await L.shot(page, '23-undo-closed.png');
  await page.keyboard.press('Control+Shift+Z');
  await page.waitForTimeout(500);
  console.log('1 やり直し', JSON.stringify(await g(() => { const gr = window.__app.grid(); return { ac: gr.getActiveCell(), closed: gr.getState().closedTreeRows.includes('sales-d1-s1'), val: window.__app.rows().find((r) => r.id === 'sales-d1-s1-t5').headcount }; })));
  // 2. 右クリックで取り消す(開いて未保存のセルで)
  await toggle('sales-d1-s1');
  const box = await L.cellBox(page, 'sales-d1-s1-t5', 'headcount');
  await page.mouse.click(box.x + 20, box.y + 10, { button: 'right' });
  await page.waitForTimeout(400);
  const items = await g(() => [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent));
  console.log('2 メニュー', items);
  await page.locator('[role="menuitem"]').filter({ hasText: 'このセルの変更を取り消す' }).click();
  await page.waitForTimeout(400);
  console.log('2 取り消し後', (await rowOf('sales-d1-s1-t5')).headcount, await g(() => window.__app.grid().getChanges().cellCount));
  // 3. 親(第一営業部)の名前を直す → 印の読み上げの名前
  await L.clickCell(page, 'sales-d1', 'name');
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText('東日本営業部');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('3 印の名前', await g(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales-d1"] .ssg-tree-toggle').getAttribute('aria-label')));
  // 4. CSV
  const csv = await g(() => window.__app.grid().exportCsv({ treeIndent: true, includeTotalRow: true }));
  const lines = csv.split('\r\n');
  console.log('4 CSV 行数', lines.length, '\n' + lines.slice(0, 8).join('\n') + '\n...\n' + lines.slice(-3).join('\n'));
  const csv2 = await g(() => window.__app.grid().exportCsv({ treeIndent: '- ' }));
  console.log('4 CSV(- )', csv2.split('\r\n').slice(1, 6).join(' | '));
  const ed = await g(() => { const d = window.__app.grid().getExportData(); return { keys: Object.keys(d), n: d.rows?.length, levels: d.treeLevels?.slice(0, 8), firstRows: d.rows?.slice(0, 3) }; });
  console.log('4 getExportData', JSON.stringify(ed).slice(0, 800));
  // CSV の集計が画面と同じか(第一課の予算)
  const csvS1 = lines.find((l) => l.includes('第一課'));
  console.log('4 CSV の第一課', csvS1);
  // 5. 列幅の自動調整(部署名の見出しの境目をダブルクリック)
  await g(() => window.__app.grid().expandAllTreeRows());
  await page.waitForTimeout(300);
  const h = await page.locator('.ssg-header-row [data-ssg-col-key="name"]').first().boundingBox();
  const w0 = h.width;
  await page.mouse.dblclick(h.x + h.width - 2, h.y + h.height / 2);
  await page.waitForTimeout(600);
  const h2 = await page.locator('.ssg-header-row [data-ssg-col-key="name"]').first().boundingBox();
  console.log('5 自動調整 幅', w0, '→', h2.width);
  // 一番深い行の名前が切れていないか(描画中の行で)
  const cut = await g(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"] .ssg-tree-cell')].map((c) => { const v = c.querySelector('.ssg-cell-value'); return { t: v.textContent, over: v.scrollWidth > v.clientWidth + 1, right: v.getBoundingClientRect().right, cellRight: c.getBoundingClientRect().right }; }).filter((x) => x.over || x.right > x.cellRight));
  console.log('5 切れている名前', JSON.stringify(cut.slice(0, 5)));
  await L.shot(page, '24-autosize.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
