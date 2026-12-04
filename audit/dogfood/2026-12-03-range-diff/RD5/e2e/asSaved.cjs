const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${process.argv[2] || 'signal'}`);
  const r = await page.evaluate(() => {
    const a = window.__app;
    const next = a.rawRows().map((x) => (x.id === 'S-00003' ? { ...x, memo: 'サーバーが返した値' } : x));
    const before = a.grid.getChanges().cellCount;
    a.grid.applyRows(next, { asSaved: true });
    a.flush();
    const after = a.rawRows().find((x) => x.id === 'S-00003').memo;
    a.grid.applyRows(a.rawRows().map((x) => (x.id === 'S-00004' ? { ...x, memo: 'applyRows ふつう' } : x)));
    a.flush();
    return { before, afterMemo: after, cellsAfter: a.grid.getChanges().cellCount, plain: a.rawRows().find((x) => x.id === 'S-00004').memo };
  });
  console.log(r);
  await browser.close();
})();
