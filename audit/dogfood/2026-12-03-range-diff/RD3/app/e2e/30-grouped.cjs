const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=grouped' });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 90000 });
  await sleep(800);
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('P000141') - 2, { align: 'start' }); });
  await sleep(800);
  const info = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration')].map((d) => d.getAttribute('data-ssg-range-decoration') + (d.querySelector('.ssg-range-decoration-label') ? '[名札]' : '')));
  console.log('frames in view', JSON.stringify(info));
  await shot(page, '30-grouped');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
