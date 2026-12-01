const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const q = process.env.Q ?? '?auto=0&fail=0&latency=300,300';
(async () => {
  const { browser, page, logs } = await open(BASE + q);
  const out = (...a) => console.log(...a);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const changes = () => ev(() => { const c = window.__c2.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.slice(0, 5).map(r => ({ k: r.rowKey, cols: r.columnKeys, row: Object.fromEntries(r.columnKeys.map(k => [k, r.row[k]])), orig: Object.fromEntries(r.columnKeys.map(k => [k, r.original[k]])) })) }; });
  const val = (id, col) => ev(([id, col]) => { const r = window.__c2.grid().getRowModel ? null : null; return null; }, [id, col]);
  const edit = async (id, col, text) => {
    const c = await cell(page, id, col);
    await c.click();
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  };
  // 1. 実棚数を打つ
  await edit('TK1-P010000', 'countQty', '230');
  out('1 edit countQty', JSON.stringify(await changes()));
  out(await checkMarks(page, 'after edit'));
  // 2. メモ
  await edit('TK1-P010000', 'note', '箱つぶれ 2');
  await edit('TK1-P010002', 'countQty', '64'); // 帳簿と同じ数
  out('2', JSON.stringify(await changes()));
  out(await checkMarks(page, 'after 3 edits'));
  // ツールチップ
  const c0 = await cell(page, 'TK1-P010000', 'countQty');
  await c0.hover();
  await page.waitForTimeout(900);
  const tip = await ev(() => [...document.querySelectorAll('.ssg-tooltip')].map(t => t.textContent));
  out('tooltip', tip);
  const desc = await c0.getAttribute('aria-description');
  out('aria-description', desc);
  await page.screenshot({ path: SHOTS + 'basic-1.png', clip: { x: 0, y: 130, width: 1500, height: 260 } });
  // 3. 外から帳簿数が変わる(直していない列)
  await ev(() => window.__c2.server.otherEdit('TK1-P010000', { bookQty: 250 }, '出荷係 木村'));
  await page.waitForTimeout(200);
  out('3 external bookQty', JSON.stringify(await changes()));
  out(await checkMarks(page, 'after external bookQty'));
  const diffText = await (await cell(page, 'TK1-P010000', 'diff')).textContent();
  const bookText = await (await cell(page, 'TK1-P010000', 'bookQty')).textContent();
  out('bookQty/diff shown', bookText, diffText);
  // 4. 外から実棚数(直した列)が来る。重ねるので自分の値のまま
  await ev(() => window.__c2.server.otherEdit('TK1-P010000', { countQty: 999 }));
  await page.waitForTimeout(200);
  out('4 external countQty (overlay)', JSON.stringify(await changes()));
  out('shown', await (await cell(page, 'TK1-P010000', 'countQty')).textContent());
  out(await checkMarks(page, 'after external countQty overlay'));
  // 5. 保存 → 競合
  await page.getByRole('button', { name: /保存\(/ }).click();
  await page.waitForSelector('.modal', { timeout: 5000 });
  await page.waitForTimeout(200);
  out('5 conflict dialog', await page.locator('.modal table').innerText());
  out('status', await page.getByTestId('status').innerText());
  out('after save', JSON.stringify(await changes()));
  out(await checkMarks(page, 'after save with conflict'));
  await page.screenshot({ path: SHOTS + 'basic-conflict.png' });
  // サーバーの値を選ぶ
  await page.getByRole('button', { name: '選んだとおりにする' }).click();
  await page.waitForTimeout(400);
  out('6 after theirs', JSON.stringify(await changes()));
  out('shown', await (await cell(page, 'TK1-P010000', 'countQty')).textContent());
  out(await checkMarks(page, 'after resolve theirs'));
  out('server', await ev(() => { const r = window.__c2.server.rows.get('TK1-P010000'); return { countQty: r.countQty, note: r.note, bookQty: r.bookQty }; }));
  out('logs', logs.join('\n'));
  await browser.close();
})();
