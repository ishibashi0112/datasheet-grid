// 基本: 編集・印・ツールチップ・読み上げ・打ち直し・元に戻す・貼り付け・Delete・チェックボックス・select・date
const { open, gotoRoster, domMarks, cell } = require('./lib.cjs');
const out = [];
const log = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); out.push(s); console.log(s); };
const changes = (page) => page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, vals: Object.fromEntries(r.columnKeys.map((k) => [k, r.row[k]])), orig: Object.fromEntries(r.columnKeys.map((k) => [k, r.original[k]])) })) }; });
const cmp = async (page, label) => {
  const m = await domMarks(page);
  const c = await changes(page);
  const vis = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-row-key]')].map((r) => r.getAttribute('data-row-key')))]);
  const visCols = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key]')].map((r) => r.getAttribute('data-ssg-col-key')))]);
  const expectedCells = c.rows.flatMap((r) => r.cols.filter((k) => visCols.includes(k)).map((k) => `${r.k}:${k}`)).filter((x) => vis.includes(x.split(':')[0])).sort();
  const expectedHeaders = c.rows.map((r) => String(r.k)).filter((k) => vis.includes(k)).sort();
  const ok = JSON.stringify(expectedCells) === JSON.stringify(m.cells) && JSON.stringify(expectedHeaders) === JSON.stringify(m.headers);
  log(`[${label}] ${ok ? 'OK' : 'MISMATCH'} chip=${m.chip} changes=${c.rowCount}r/${c.cellCount}c dom.cells=${JSON.stringify(m.cells)} dom.headers=${JSON.stringify(m.headers)}${ok ? '' : ' expected.cells=' + JSON.stringify(expectedCells) + ' expected.headers=' + JSON.stringify(expectedHeaders)} noTri=${m.marksWithoutTri} strayTri=${m.strayTri}`);
  return { m, c, ok };
};
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  const shots = '../shots/';
  // 1) Name を直す
  await (await cell(page, 'E00001', 'nameEn')).click();
  await page.keyboard.type('Daisuke W.');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await cmp(page, '1 edit nameEn');
  log('status:', await page.textContent('#status'), 'save btn:', await page.textContent('#save'));
  // ツールチップ
  await (await cell(page, 'E00001', 'nameEn')).hover();
  await page.waitForTimeout(900);
  const tip = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent));
  log('tooltip:', tip);
  await page.screenshot({ path: shots + '01-edit-tooltip.png', clip: { x: 0, y: 240, width: 800, height: 200 } });
  const aria = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-row[data-row-key="E00001"] .ssg-body-cell[data-ssg-col-key="nameEn"]');
    const rh = [...document.querySelectorAll('.ssg-body-row[data-row-key="E00001"] .ssg-row-header-cell')].map((x) => ({ desc: x.getAttribute('aria-description'), label: x.getAttribute('aria-label'), cls: x.className }));
    return { desc: c.getAttribute('aria-description'), label: c.getAttribute('aria-label'), title: c.getAttribute('title'), rh };
  });
  log('aria:', aria);
  // 2) 元の値へ打ち直す
  await page.mouse.move(5, 5);
  await (await cell(page, 'E00001', 'nameEn')).click();
  await page.keyboard.type('Daisuke Watanabe');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await cmp(page, '2 retype original');
  // 3) いろいろ直す
  // salary: 数値
  await (await cell(page, 'E00002', 'salary')).click();
  await page.keyboard.type('450000');
  await page.keyboard.press('Enter');
  // department: select(Enter で開いて ↓ Enter)
  await (await cell(page, 'E00003', 'department')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  // remote: checkbox を Space
  await (await cell(page, 'E00004', 'remote')).click();
  await page.keyboard.press('Space');
  // hireDate: 文字から打ち始める
  await (await cell(page, 'E00005', 'hireDate')).click();
  await page.keyboard.type('2020/4/1');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await cmp(page, '3 several edits');
  await page.screenshot({ path: shots + '02-several.png' });
  // 4) 貼り付け(TSV 2 行 × 2 列 を E00006 の Title, Type)
  await page.evaluate(() => navigator.clipboard.writeText('Manager\tContract\nDirector\tIntern'));
  await (await cell(page, 'E00006', 'title')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  await cmp(page, '4 paste 2x2');
  // 5) Delete で E00008 phone, notes をクリア
  await (await cell(page, 'E00008', 'phone')).click();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  await cmp(page, '5 delete 2 cells');
  // 空になったセルのツールチップ
  await (await cell(page, 'E00008', 'phone')).hover();
  await page.waitForTimeout(900);
  log('tooltip phone:', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent)));
  await (await cell(page, 'E00004', 'remote')).hover();
  await page.waitForTimeout(900);
  log('tooltip remote:', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent)));
  await page.mouse.move(5, 5);
  // 6) Ctrl+Z を 2 回 → Delete と貼り付けが戻る
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  await cmp(page, '6a undo delete');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  await cmp(page, '6b undo paste');
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(200);
  await cmp(page, '6c redo paste');
  // 7) 入力エラー: 名前を空に
  await (await cell(page, 'E00009', 'name')).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  await cmp(page, '7 invalid name');
  await (await cell(page, 'E00009', 'name')).hover();
  await page.waitForTimeout(900);
  log('tooltip invalid+unsaved:', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent)));
  await page.screenshot({ path: shots + '03-invalid-unsaved.png', clip: { x: 0, y: 240, width: 800, height: 400 } });
  await page.mouse.move(5, 5);
  log('chip text:', await page.evaluate(() => document.querySelector('.ssg-bar-chip--unsaved')?.outerHTML));
  await page.screenshot({ path: shots + '04-bottom-bar.png', clip: { x: 0, y: 840, width: 1400, height: 60 } });
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t1.txt', out.join('\n'));
  await browser.close();
})();
