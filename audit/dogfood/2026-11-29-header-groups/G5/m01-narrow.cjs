const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2, url: 'http://127.0.0.1:5605/min.html?case=narrow', viewport: { width: 900, height: 600 } });
  await page.mouse.move(5, 5);
  await shot(page, 'm01-narrow', { x: 0, y: 0, width: 700, height: 200 });
  const r = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((cell) => {
    const b = cell.querySelector('button')?.getBoundingClientRect();
    const t = cell.querySelector('.ssg-col-group-title');
    const cr = cell.getBoundingClientRect();
    return `${cell.dataset.ssgColGroup}: cell ${cr.x}+${cr.width} title ${t.getBoundingClientRect().width} scrollW ${t.scrollWidth} btn ${b?.x}+${b?.width} ov=${getComputedStyle(t).overflow} to=${getComputedStyle(t).textOverflow}`;
  }));
  console.log(r.join('\n'));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
