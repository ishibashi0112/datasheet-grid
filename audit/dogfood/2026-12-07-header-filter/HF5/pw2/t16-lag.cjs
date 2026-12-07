// 欄に打った後、表の行・下部バー・getRowCounts が条件に追いつくまで
const { open, counts, filters, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const snap = () => page.evaluate(() => {
    const bar = document.querySelector('.ssg-bar-chip')?.textContent;
    const staffCells = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="staff"]')].slice(0, 5).map((c) => c.textContent);
    return { f: JSON.stringify(window.__grid.getState().filters.columnFilters.staff ?? null), shown: window.__grid.getRowCounts().shown, bar, staffCells: staffCells.join(',') };
  });
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤', { delay: 30 });
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) { out.push(`${Date.now() - t0}ms ${JSON.stringify(await snap())}`); await page.waitForTimeout(250); }
  await page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t16-lag-${process.env.BASE?.includes('5785') ? 'react' : 'solid'}.png` });
  // 何もしないでマウスを動かすと?
  await page.mouse.move(600, 500);
  await page.waitForTimeout(300);
  out.push('マウスを動かした後 ' + JSON.stringify(await snap()));
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => l.split('\n')[0].slice(0, 300)).join('\n'));
  await browser.close();
})();
