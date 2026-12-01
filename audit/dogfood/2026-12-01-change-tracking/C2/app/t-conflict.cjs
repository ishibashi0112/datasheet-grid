const { open, checkMarks, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&latency=400,400&group=1&overlay=1`);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const ch = () => ev(() => window.__c2.grid().getChanges().rows.map(r => ({ k: r.rowKey, cols: r.columnKeys, v: r.columnKeys.map(c => r.row[c]), o: r.columnKeys.map(c => r.original[c]) })));
  const edit = async (id, col, text, f2) => { const c = await cell(page, id, col); await c.click(); if (f2) await page.keyboard.press('F2'); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
  const srv = (id) => ev((id) => { const r = window.__c2.server.rows.get(id); return { countQty: r.countQty, counter: r.counter, location: r.location }; }, id);
  await edit('TK1-P010000', 'countQty', '10');
  await edit('TK1-P010000', 'location', 'Q-1', true);
  await edit('TK1-P010001', 'countQty', '20');
  await edit('TK1-P010002', 'countQty', '30');
  // ほかの人: P010000 実棚数 15、P010001 実棚数 20(自分と同じ)、P010002 は棚番だけ
  await ev(() => { const s = window.__c2.server; s.otherEdit('TK1-P010000', { countQty: 15 }); s.otherEdit('TK1-P010001', { countQty: 20 }); s.otherEdit('TK1-P010002', { location: 'W-9-9' }); });
  await page.waitForTimeout(300);
  out('before save', JSON.stringify(await ch()));
  await page.getByRole('button', { name: /保存\(/ }).click();
  await page.waitForSelector('.modal');
  out('dialog', await page.locator('.modal table tbody').innerText());
  out('after save (dialog open)', JSON.stringify(await ch()));
  // 待つ間にもう一度打つ
  await page.getByRole('button', { name: 'すべて自分の値' }).click();
  await page.getByRole('button', { name: '選んだとおりにする' }).click();
  await page.waitForTimeout(900);
  out('status', await page.getByTestId('status').innerText());
  out('after mine', JSON.stringify(await ch()), JSON.stringify(await srv('TK1-P010000')));
  out('shown P010002 location', await (await cell(page, 'TK1-P010002', 'location')).textContent());
  out(await checkMarks(page, 'c'));
  // 元に戻す: 自分の値で送り直した後の Ctrl+Z
  await (await cell(page, 'TK1-P010005', 'name')).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  out('after undo', JSON.stringify(await ch()));
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
})();
