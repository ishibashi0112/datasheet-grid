const { open, ask } = require('./lib');
const show = (r) => {
  console.log('REPLY:', r.reply, r.dialog ? '(dialog)' : '');
  for (const t of r.tools) console.log('TOOL', t.name, JSON.stringify(t.input), '\n  =>', JSON.stringify(t.output).slice(0, 1500));
};
(async () => {
  const { browser, page, logs } = await open();
  show(await ask(page, '在庫 10 以下の東京の品を少ない順に'));
  console.log('---- B');
  const r = await ask(page, 'C-1234 へ移って');
  show(r);
  const st = await page.evaluate(() => ({ state: window.__grid.getState(), active: window.__grid.getActiveCell?.(), counts: window.__grid.getRowCounts() }));
  console.log('STATE', JSON.stringify(st.state.filters ?? st.state.columnFilters ?? st.state).slice(0, 600));
  console.log('sort', JSON.stringify(st.state.sort), 'active', JSON.stringify(st.active), 'counts', JSON.stringify(st.counts));
  await page.screenshot({ path: '../shots/s2-goto.png' });
  console.log('---- C');
  show(await ask(page, '単価がいちばん高い品は'));
  await page.screenshot({ path: '../shots/s2-price.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
