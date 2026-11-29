const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 700 } });
  await L.pinVia(page, 'qty', '右に固定');
  const b = await L.groupBox(page, 'money', 1);
  console.log(JSON.stringify(await L.headerInfo(page)));
  await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
  await page.waitForTimeout(300);
  await L.shot(page, '25-qty-right', { x: 900, y: 60, width: 500, height: 200 });
  const ov = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const l = e.querySelector('.ssg-col-group-label'); return `${e.getAttribute('data-ssg-col-group')}[${e.closest('[data-pane]').getAttribute('data-pane')}] cell=${Math.round(e.getBoundingClientRect().width)} label scroll=${l.scrollWidth} client=${l.clientWidth}`; }));
  console.log(ov.join('\n'));
  // さらに狭く: 数量の幅を最小へ
  const h = await L.headerBox(page, 'qty');
  await L.dragFrom(page, { x: h.x + h.w - 2, y: h.y + h.h - 15 }, { x: h.x + 10, y: h.y + h.h - 15 });
  const b2 = await L.groupBox(page, 'money', 1);
  await page.mouse.move(b2.x + b2.w / 2, b2.y + b2.h / 2);
  await page.waitForTimeout(300);
  await L.shot(page, '25-qty-right-narrow', { x: 900, y: 60, width: 500, height: 200 });
  console.log('narrow', JSON.stringify(b2));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
