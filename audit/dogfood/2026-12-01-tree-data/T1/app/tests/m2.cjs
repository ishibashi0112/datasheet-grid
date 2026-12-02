const { openStatic } = require('./static.cjs');
(async () => {
  const { browser, page, logs } = await openStatic('mini', 'dist-dev', '?mode=tree&parentOwn=1&total=1');
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const snap = () => g(() => ({
    rows: [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((r) => `${r.dataset.rowKey}:${r.querySelector('[data-ssg-col-key="budget"]').textContent}${r.querySelector('[data-ssg-col-key="budget"]').getAttribute('aria-readonly') ? '(ro)' : ''}${r.getAttribute('aria-expanded') ? '[' + r.getAttribute('aria-expanded') + ']' : ''}${r.classList.contains('ssg-body-row--tree-unmatched') ? '(薄)' : ''}`).join(' '),
    total: document.querySelector('.ssg-total-row [data-ssg-col-key="budget"]')?.textContent,
    bar: document.querySelector('.ssg-bar--bottom')?.innerText.split('\n')[0],
  }));
  console.log('絞り込みなし', JSON.stringify(await snap()));
  await g(() => window.__app.grid().applyState({ filters: { globalText: '部長0' } }));
  await page.waitForTimeout(500);
  console.log('「部長0」(親だけ当たる)', JSON.stringify(await snap()));
  await g(() => window.__app.grid().applyState({ filters: { globalText: '社長' } }));
  await page.waitForTimeout(500);
  console.log('「社長」(一番上だけ当たる)', JSON.stringify(await snap()));
  await g(() => window.__app.grid().applyState({ filters: { globalText: '' } }));
  await page.waitForTimeout(300);
  // 親を閉じた状態の合計行
  await g(() => window.__app.grid().collapseAllTreeRows());
  await page.waitForTimeout(300);
  console.log('全部閉じた', JSON.stringify(await snap()));
  // 末端を全部消して親を末端にする(行の削除)
  await g(() => { /* noop */ });
  console.log(logs.join('\n'));
  await browser.close();
})();
