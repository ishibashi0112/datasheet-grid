const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open({ dsf: 2 });
  await page.goto(BASE + '/?page=3');
  await page.waitForTimeout(1500);
  await page.getByTestId('theme').click();
  await page.waitForTimeout(500);
  log('html class', await page.evaluate(() => document.documentElement.className));
  await shot(page, 'dark-desktop.png', { clip: { x: 80, y: 560, width: 1120, height: 130 } });
  // loading with rows in dark
  await page.evaluate(() => { window.__simFail = '0'; window.__simDelay = 3000; });
  await page.getByTestId('reload').click();
  await page.waitForTimeout(500);
  await shot(page, 'dark-loading.png', { clip: { x: 80, y: 50, width: 1120, height: 300 } });
  // check pager styles: colors of current page button vs others
  const st = await page.evaluate(() => {
    const g = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { color: s.color, bg: s.backgroundColor, border: s.borderColor }; };
    return { cur: g('.ssg-pager-button[aria-current="page"]'), other: g('.ssg-pager-button--page:not([aria-current])'), select: g('.ssg-pager-size-select'), range: g('.ssg-pager-range'), barBg: g('.ssg-pager')?.bg };
  });
  log(JSON.stringify(st));
  await page.waitForTimeout(3000);
  // reload page in dark directly (SSR flash?)
  await page.goto(BASE + '/?page=3');
  await page.waitForTimeout(300);
  await shot(page, 'dark-reload-early.png', { clip: { x: 0, y: 0, width: 1280, height: 700 }, scale: 'css' });
  const c = interesting(logs); if (c.length) log('console', c.join('\n'));
  await browser.close();
})();
