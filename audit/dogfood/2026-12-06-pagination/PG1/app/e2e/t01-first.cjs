const { open, waitLoaded, pageInfo, visibleRows, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/');
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + '01-loading-skeleton.png' });
  const during = await page.evaluate(() => ({
    rootClass: document.querySelector('.ssg-root').className,
    busy: [...document.querySelectorAll('[aria-busy]')].map((e) => e.getAttribute('role') + ':' + e.getAttribute('aria-busy')),
    bottom: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent,
    pager: document.querySelector('.ssg-pager')?.outerHTML?.slice(0, 300),
  }));
  console.log('during', JSON.stringify(during, null, 1));
  await waitLoaded(page);
  await page.screenshot({ path: SHOTS + '02-loaded.png' });
  console.log('info', JSON.stringify(await pageInfo(page)));
  const vr = await visibleRows(page);
  console.log('rows', vr.length, JSON.stringify(vr.slice(0, 3)), JSON.stringify(vr.slice(-3)));
  const after = await page.evaluate(() => ({
    url: location.href,
    pager: document.querySelector('.ssg-pager')?.innerText,
    bottom: [...document.querySelectorAll('[class*="ssg-bottom"]')].map((e) => e.className).slice(0, 5),
    gridAttrs: [...document.querySelectorAll('[role="grid"],[role="treegrid"]')].map((e) => ({ rc: e.getAttribute('aria-rowcount'), busy: e.getAttribute('aria-busy') })),
    log: window.__pg1.log.pageChanges.length + ' / state ' + window.__pg1.log.stateChanges.length,
  }));
  console.log('after', JSON.stringify(after, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
