const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2, query: process.env.Q ?? '' });
  await sleep(800);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(500);
  if (process.env.ORIG) { await page.click('[data-testid=opt-original]'); await sleep(500); }
  await page.evaluate(() => window.__app.grid().scrollToRow(245, { align: 'start' }));
  await sleep(600);
  const box = await page.locator('.ssg-root').boundingBox();
  await shot(page, '05-removed-look' + (process.env.ORIG ? '-orig' : ''), { clip: { x: box.x, y: box.y + 40, width: box.width, height: 420 } });
  const info = await page.evaluate(() => {
    const r = document.querySelectorAll('.ssg-body-row--removed');
    return [...r].map((el) => ({ key: el.getAttribute('data-row-key'), pane: el.getAttribute('data-pane'), html: el.outerHTML.slice(0, 1200) })).slice(0, 3);
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();
