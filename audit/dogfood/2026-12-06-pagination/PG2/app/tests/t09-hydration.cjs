const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  for (const [path, name] of [['/empty', 'empty'], ['/?page=3', 'p3'], ['/band?page=2', 'band'], ['/custom-bar?page=2', 'custom'], ['/auto', 'auto']]) {
    const { browser, page, logs } = await open();
    // capture server html snapshot of pager & rows before hydration by disabling JS? compare after
    const resp = await page.request.get(BASE + path);
    const html = await resp.text();
    const ssrIdx = [...html.matchAll(/aria-rowindex="(\d+)"/g)].map((m) => +m[1]);
    const ssrRange = (html.match(/class="ssg-pager-range"[^>]*>([^<]*)</) || [])[1];
    await page.goto(BASE + path);
    await page.waitForTimeout(500);
    await shot(page, `hyd-${name}-early.png`);
    await page.waitForTimeout(2500);
    const after = await page.evaluate(() => ({
      idx: [...new Set([...document.querySelectorAll('[role=row][aria-rowindex]')].map((r) => +r.getAttribute('aria-rowindex')))].sort((a, b) => a - b),
      range: document.querySelector('.ssg-pager-range')?.textContent,
      info: window.__grid?.getPageInfo(),
    }));
    log(path, 'ssr idx', ssrIdx.slice(0, 3), ssrIdx.length, 'ssr range', ssrRange, '| client idx', after.idx.slice(0, 3), after.idx.length, 'range', after.range, JSON.stringify(after.info));
    await shot(page, `hyd-${name}.png`);
    const c = interesting(logs);
    log('  console:', c.length ? '\n  ' + c.join('\n  ') : 'none');
    await browser.close();
  }
})();
