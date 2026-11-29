const { open, BASE } = require('./lib.cjs');
const ctxs = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell [data-w]')].map((e) => e.closest('.ssg-col-group-cell').getAttribute('data-ssg-col-group') + ':w=' + e.getAttribute('data-w') + ':open=' + e.getAttribute('data-open') + ':cell=' + Math.round(e.closest('.ssg-col-group-cell').getBoundingClientRect().width)).join(' '));
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + process.argv[2] || '/employees');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1200);
  console.log('initial', await ctxs(page));
  const b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-toggle').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(300);
  console.log('contact closed', await ctxs(page));
  // 列 氏名 の幅を変える(列の右端を引く)
  const h = await page.locator('.ssg-header-row [data-ssg-col-key="name"]').first().boundingBox();
  await page.mouse.move(h.x + h.width - 2, h.y + h.height - 10);
  await page.mouse.down();
  for (let i = 1; i <= 4; i++) await page.mouse.move(h.x + h.width - 2 + 15 * i, h.y + h.height - 10);
  await page.mouse.up();
  await page.waitForTimeout(300);
  console.log('name +60', await ctxs(page));
  // ツールパネル無しで列を隠す: applyState で
  await page.evaluate(() => { const s = window.__grid.getState(); window.__grid.applyState({ columns: s.columns.map((c) => (c.key === 'position' ? { ...c, visible: false } : c)) }); });
  await page.waitForTimeout(300);
  console.log('position hidden', await ctxs(page));
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
