const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  for (const [label, how, target] of [
    ['applyRows other row', 'applyRows', 'P-00009'],
    ['applyRows same row other col', 'applyRows', 'P-00002'],
    ['setRows other row', 'setRows', 'P-00009'],
    ['setRows same row other col', 'setRows', 'P-00003'],
  ]) {
    const editRow = label.includes('same') ? target : (how === 'setRows' ? 'P-00004' : 'P-00002');
    await L.clickCell(page, editRow, 'memo');
    await page.keyboard.type('abc');
    await page.waitForTimeout(80);
    await page.evaluate(([how, target]) => {
      const f = (prev) => prev.map((r) => (r.id === target ? { ...r, updatedAt: '2099-01-01', stock: (r.stock ?? 0) + 1 } : r));
      if (how === 'applyRows') window.__grid.current.applyRows(f, { undoable: false });
      else window.__app.setRows(f);
    }, [how, target]);
    await page.waitForTimeout(100);
    const open = await page.locator('.ssg-cell-editor').count();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    log(label, '| editor open before Enter:', open, '| memo now', await rowVals(editRow, ['memo']));
  }
  await L.checkMarks(page, 'end');
  log((await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
