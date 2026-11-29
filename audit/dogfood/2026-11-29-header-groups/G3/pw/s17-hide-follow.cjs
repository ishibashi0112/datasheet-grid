const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  const cell = (rowKey, colKey) => page.evaluate(([r, c]) => {
    const el = document.querySelector(`[role="row"][data-row-key="${r}"] [role="gridcell"][data-ssg-col-key="${c}"]`);
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, [rowKey, colKey]);
  const activeKey = () => page.evaluate(() => {
    const a = window.__grid.getActiveCell();
    const keys = [...document.querySelectorAll('[role="row"][data-row-key="3"] [role="gridcell"][data-ssg-col-key]')].sort((x, y) => Number(x.getAttribute('aria-colindex')) - Number(y.getAttribute('aria-colindex'))).map((e) => e.getAttribute('data-ssg-col-key'));
    return `${JSON.stringify(a)} → ${keys[a.col]}`;
  });
  const c = await cell(3, 'status');
  await page.mouse.click(c.x, c.y);
  console.log('状態を選ぶ:', await activeKey());
  await L.openToolPanelColumns(page, 'company');
  const hs = await page.$$('[role="dialog"] .ssg-chooser-toggle');
  for (const h of hs) if ((await h.textContent()).trim() === '住所') await h.click();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('ツールパネルで住所を隠した後:', await activeKey());
  await browser.close();
})();
