const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const res = await page.evaluate(async () => {
    const g = window.__rc1.grid(); const out = {};
    g.openFind({ query: '有限会社', replace: true });
    out.sync = g.replaceNext('(有)');
    await new Promise(r => requestAnimationFrame(() => r()));
    out.raf1 = g.replaceNext('(有)');
    await new Promise(r => setTimeout(r, 50));
    out.t50 = g.replaceNext('(有)');
    // closeFind 後の replaceAll
    g.closeFind();
    out.afterClose = await g.replaceAll('(有)');
    // 検索バーを開かずに replaceAll だけ
    return out;
  });
  console.log(res, logs);
  await browser.close();
})();
