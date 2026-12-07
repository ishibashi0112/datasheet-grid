const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off', dpr: 2, viewport: { width: 1300, height: 700 } });
  for (const [k, t] of [['price', 'abc'], ['arrival', '>12/1'], ['arrival', '13/45'], ['stock', '10..5']]) {
    await L.input(page, k).click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(t);
    await L.settle(page, 600);
    const attrs = await L.input(page, k).evaluate((e) => [...e.attributes].map(a => a.name + '=' + a.value).join(' | '));
    const desc = await page.evaluate(() => { const e = document.activeElement; const id = e.getAttribute('aria-describedby'); return id ? id.split(' ').map(i => document.getElementById(i)?.textContent).join(' / ') : null; });
    const tip = await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map(e => e.textContent + (e.offsetParent ? '' : '(hidden)')).join(' / '));
    console.log(k, t, JSON.stringify((await L.filters(page)).columnFilters[k] ?? null), '\n  attrs', attrs, '\n  desc', desc, '\n  tip', tip);
    await page.screenshot({ path: `../shots/v08-invalid-${k}.png`, clip: { x: 0, y: 120, width: 1300, height: 300 } });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
