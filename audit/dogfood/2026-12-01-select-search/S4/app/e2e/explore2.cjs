const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await clickCell(page, 'IN-00003', 'equipmentId');
  await page.keyboard.type('P-01', { delay: 50 });
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].slice(0, 10).map(o => {
    const l = o.querySelector('.ssg-select-editor-option-label'); const d = o.querySelector('.ssg-select-editor-option-description');
    return { text: l.textContent, lw: l.clientWidth, lsw: l.scrollWidth, d: d?.textContent, dw: d?.clientWidth, dsw: d?.scrollWidth, ow: o.clientWidth, title: o.getAttribute('title') };
  }));
  console.table(m);
  const pop = await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const r = p.getBoundingClientRect(); return { w: r.width, cs: getComputedStyle(p).minWidth, inline: p.getAttribute('style') }; });
  console.log(pop);
  await shot(page, '01b-zoom', { x: 215, y: 290, width: 260, height: 280 });
  await browser.close();
})();
