const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 900, height: 600 } });
  const labels = () => page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => {
    const b = e.getBoundingClientRect();
    const t = e.querySelector('.ssg-col-group-title') || e.querySelector('.ssg-col-group-label');
    const tb = t.getBoundingClientRect();
    return `${e.getAttribute('data-ssg-col-group')}[${e.closest('[data-pane]')?.getAttribute('data-pane')}] cell ${Math.round(b.x)}-${Math.round(b.x + b.width)} title ${Math.round(tb.x)}-${Math.round(tb.x + tb.width)}`;
  }).join('\n   '));
  const grid = await page.$('[role="grid"]');
  const gb = await grid.boundingBox();
  console.log('最初:\n   ' + await labels());
  await page.mouse.move(gb.x + 500, gb.y + 300);
  for (const step of [150, 150, 150, 150, 150, 150]) {
    await page.mouse.wheel(step, 0);
    await page.waitForTimeout(250);
    const sp = await page.evaluate(() => JSON.stringify(window.__grid.getScrollPosition()));
    console.log('scroll', sp, '\n   ' + await labels());
  }
  await L.shot(page, '18-scrolled-mid');
  await page.mouse.wheel(-300, 0);
  await page.waitForTimeout(300);
  await L.shot(page, '18-scrolled-back');
  console.log('戻す:\n   ' + await labels());
  // 右端まで
  await page.mouse.wheel(3000, 0);
  await page.waitForTimeout(400);
  await L.shot(page, '18-scrolled-end');
  console.log('右端:\n   ' + await labels());
  // Ctrl+End(末尾の行)
  const c = await page.evaluate(() => { const el = document.querySelector('[role="gridcell"][data-ssg-col-key="code"]'); const b = el.getBoundingClientRect(); return { x: b.x + 5, y: b.y + 5 }; });
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(2000);
  await L.shot(page, '18-ctrl-end');
  console.log('Ctrl+End:', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), await labels());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
