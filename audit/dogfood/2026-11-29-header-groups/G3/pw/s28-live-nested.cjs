const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 500 } });
  await page.selectOption('[data-testid="drag-motion"]', 'live');
  const g = await L.gripOf(page, 'company');
  const ph = await L.headerBox(page, 'phone');
  let info;
  await L.dragFrom(page, g, { x: ph.x + ph.w - 10, y: g.y }, { beforeUp: async () => {
    info = await page.evaluate(() => ({
      groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-group')}:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' '),
      cols: [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')].map((e) => { const b = e.getBoundingClientRect(); return `${e.getAttribute('data-ssg-col-key')}:${Math.round(b.x)}-${Math.round(b.x + b.width)}`; }).join(' '),
    }));
    await L.shot(page, '28-live-company-after-phone', { x: 0, y: 60, width: 800, height: 260 });
  } });
  console.log(JSON.stringify(info, null, 1));
  console.log('=>', await L.order(page));
  await browser.close();
})();
