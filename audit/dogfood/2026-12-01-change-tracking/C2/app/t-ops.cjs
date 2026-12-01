const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs, context } = await open(BASE + '?auto=0&fail=0&latency=300,300&overlay=1');
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const changes = () => ev(() => { const c = window.__c2.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.slice(0, 8).map(r => ({ k: r.rowKey, cols: r.columnKeys, row: Object.fromEntries(r.columnKeys.map(k => [k, r.row[k]])) })) }; });
  // 貼り付け
  await ev(() => navigator.clipboard.writeText('5\n6\n7'));
  await (await cell(page, 'TK1-P010000', 'countQty')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  out('paste', JSON.stringify(await changes()));
  out(await checkMarks(page, 'paste'));
  // フィルハンドル: P010002 の 7 から下へ 3 行
  await (await cell(page, 'TK1-P010002', 'countQty')).click();
  const hb = await page.locator('.ssg-fill-handle').boundingBox();
  const target = await (await cell(page, 'TK1-P010005', 'countQty')).boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2, target.y + target.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  out('fill', JSON.stringify(await changes()));
  out(await checkMarks(page, 'fill'));
  // チェックボックス
  const cb = (await cell(page, 'TK1-P010001', 'checked')).locator('input, [role="checkbox"], .ssg-checkbox').first();
  out('checkbox count', await cb.count());
  await (await cell(page, 'TK1-P010001', 'checked')).click();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  out('checkbox on', JSON.stringify(await changes()));
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  out('checkbox off', JSON.stringify(await changes()));
  // Delete で範囲を消す(保存済みは null なので印が消える)
  await (await cell(page, 'TK1-P010000', 'countQty')).click();
  await (await cell(page, 'TK1-P010002', 'countQty')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  out('delete', JSON.stringify(await changes()));
  out(await checkMarks(page, 'delete'));
  // select エディタ
  await (await cell(page, 'TK1-P010006', 'counter')).dblclick();
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out('select', JSON.stringify(await changes()));
  // 合計行と固定行に印が無いこと
  out('marks on pinned/total', await ev(() => ({ pinned: document.querySelectorAll('.ssg-pinned-rows .ssg-body-cell--unsaved, .ssg-pinned-rows .ssg-row-header-cell--unsaved').length, total: document.querySelectorAll('.ssg-total-row .ssg-body-cell--unsaved, .ssg-total-row.ssg-body-row--unsaved').length, group: document.querySelectorAll('[data-ssg-group-row].ssg-body-row--unsaved, [data-ssg-group-row] .ssg-body-cell--unsaved').length })));
  out('total row text', await page.locator('.ssg-total-row').first().innerText());
  await page.screenshot({ path: SHOTS + 'ops-1.png', clip: { x: 0, y: 130, width: 1500, height: 380 } });
  // 2倍で印を見る
  out('logs', logs.join('\n'));
  await browser.close();
})();
