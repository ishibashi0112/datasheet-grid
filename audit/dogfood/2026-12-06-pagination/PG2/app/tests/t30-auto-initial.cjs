const { open, BASE, interesting } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const html = await (await page.request.get(BASE + '/auto?page=3')).text();
  console.log('ssr range', (html.match(/class="ssg-pager-range"[^>]*>([^<]*)</) || [])[1], 'ssr first row idx', [...html.matchAll(/aria-rowindex="(\d+)"/g)].map((m) => +m[1]).filter((x) => x > 1)[0]);
  await page.goto(BASE + '/auto?page=3');
  await page.waitForTimeout(2500);
  console.log('client', JSON.stringify(await page.evaluate(() => ({ info: window.__grid.getPageInfo(), url: location.search, calls: window.__log.pageChanges.map((p) => `${p.page}@${p.pageSize}`) }))));
  const c = interesting(logs); if (c.length) console.log(c.join('\n'));
  await browser.close();
})();
