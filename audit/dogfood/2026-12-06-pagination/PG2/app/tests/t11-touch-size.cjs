const { open, BASE } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(BASE + '/?page=3');
  await page.waitForTimeout(2000);
  const r = await page.evaluate(() => {
    const sz = (sel) => [...document.querySelectorAll(sel)].slice(0, 2).map((e) => { const b = e.getBoundingClientRect(); return `${Math.round(b.width)}x${Math.round(b.height)}`; });
    return {
      coarse: matchMedia('(pointer: coarse)').matches,
      anyCoarse: matchMedia('(any-pointer: coarse)').matches,
      hoverNone: matchMedia('(hover: none)').matches,
      pager: sz('.ssg-pager-button'),
      iconBtn: sz('.ssg-icon-btn'),
      clearSearch: sz('.ssg-root input'),
      rowH: sz('[role=row][aria-rowindex="102"]'),
    };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
