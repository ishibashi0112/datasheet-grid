const { open, BASE, state, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  for (const path of ['/?page=999', '/empty?page=5', '/empty?page=999', '/?page=0', '/?page=abc']) {
    const { browser, page, logs } = await open();
    const html = await (await page.request.get(BASE + path)).text();
    const ssrRange = (html.match(/class="ssg-pager-range"[^>]*>([^<]*)</) || [])[1];
    await page.goto(BASE + path);
    await page.waitForTimeout(300);
    const early = (await state(page)).pageInfo;
    await page.waitForTimeout(2500);
    const st = await state(page);
    log(path, '| ssr', ssrRange, '| early', JSON.stringify(early), '| final', JSON.stringify(st.pageInfo), st.range, '| url', st.url, '| onPageChange', JSON.stringify(await page.evaluate(() => window.__log.pageChanges.map((p) => p.page))));
    const c = interesting(logs); if (c.length) log('  ', c.join('\n  '));
    await browser.close();
  }
})();
