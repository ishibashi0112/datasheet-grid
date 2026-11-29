const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(500);
  await shot('16-print-emulated');
  const info = await page.evaluate(() => {
    const r = document.querySelector('.ssg-root').getBoundingClientRect();
    const groups = [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const b = e.getBoundingClientRect(); return `${e.dataset.ssgColGroup} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}`; });
    return { root: [r.x, r.y, r.width, r.height].map(Math.round), groups };
  });
  console.log(JSON.stringify(info));
  await page.pdf({ path: 'shots/16-print.pdf', format: 'A4', landscape: true, printBackground: true });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
