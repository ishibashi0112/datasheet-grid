const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?mountEarly=1' });
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  await page.waitForTimeout(500);
  let st = await L.appState(page);
  console.log('先に描いて後から行(保存なし): 閉じた数', st.state.closedTreeRows.length, '見える行', await g(() => document.querySelector('.ssg-bar--bottom')?.innerText.split('\n')[0]));
  await L.check(page, 'mountEarly 保存なし');
  // 2 つ閉じて保存させる
  await g(() => { const gr = window.__app.grid(); gr.setTreeRowOpen('sales-d1', false); });
  await page.waitForTimeout(300);
  const saved = await g(() => JSON.parse(localStorage.getItem('dept-budget-grid')).closedTreeRows.length);
  console.log('保存した閉じた数', saved);
  await page.reload();
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(800);
  st = await L.appState(page);
  console.log('mountEarly + 保存あり リロード後 閉じた数', st.state.closedTreeRows.length, 'sales-d1 閉じている?', st.state.closedTreeRows.includes('sales-d1'));
  await L.check(page, 'mountEarly 保存あり');
  console.log(logs.join('\n'));
  await browser.close();
})();
