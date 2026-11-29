const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  const key = () => page.evaluate(() => {
    const a = window.__grid.getActiveCell();
    if (!a) return 'none';
    const row = document.querySelector(`[role="row"][data-row-index="${a.row}"]`);
    const cells = [...document.querySelectorAll(`[role="row"][data-row-index="${a.row}"] [role="gridcell"][data-ssg-col-key]`)].sort((x, y) => Number(x.getAttribute('aria-colindex')) - Number(y.getAttribute('aria-colindex')));
    return `${a.row}:${cells[a.col]?.getAttribute('data-ssg-col-key')}`;
  });
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('shipping', false); window.__grid.setColumnGroupOpen('money', false); });
  await page.waitForTimeout(300);
  const c = await page.evaluate(() => { const el = document.querySelector('[role="row"][data-row-key="2"] [role="gridcell"][data-ssg-col-key="company"]'); const b = el.getBoundingClientRect(); return { x: b.x + 10, y: b.y + 10 }; });
  await page.mouse.click(c.x, c.y);
  const seq = [];
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'Control+ArrowLeft', 'Control+ArrowRight', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(k);
    await page.waitForTimeout(80);
    seq.push(`${k}→${await key()}`);
  }
  console.log(seq.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
