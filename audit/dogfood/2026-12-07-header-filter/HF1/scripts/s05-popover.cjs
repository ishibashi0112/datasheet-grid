const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const inp = L.input(page, 'name');
  await inp.click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  const pop = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return d ? { cls: d.className, html: d.innerHTML.replace(/\s+/g, ' ').slice(0, 1500), active: document.activeElement?.outerHTML.slice(0, 200) } : null;
  });
  console.log(JSON.stringify(pop, null, 1));
  await page.screenshot({ path: '../shots/05-popover-name.png' });
  // 打つ
  const t1 = Date.now();
  await page.keyboard.type('ボルト', { delay: 10 });
  let stateAt = null, rowsAt = null;
  for (let i = 0; i < 80; i++) {
    const s = await page.evaluate(() => ({ f: JSON.stringify(window.__grid.getState().filters.columnFilters), c: window.__grid.getRowCounts().shown }));
    const dt = Date.now() - t1;
    if (stateAt == null && s.f !== '{}') stateAt = dt;
    if (rowsAt == null && s.c === 312) rowsAt = dt;
    if (rowsAt != null && stateAt != null) break;
    await page.waitForTimeout(20);
  }
  console.log('popover typing: state at', stateAt, 'rows at', rowsAt);
  console.log('header input value now', await inp.inputValue());
  await page.screenshot({ path: '../shots/05b-popover-typed.png' });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
