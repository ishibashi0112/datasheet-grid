const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const measure = (page) => page.evaluate(() => {
  const root = document.querySelector('.ssg-root');
  const nav = document.querySelector('nav.ssg-pager');
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
  const vis = (el) => el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
  const btns = [...document.querySelectorAll('.ssg-pager-button')].filter(vis).map((b) => ({ t: b.textContent, label: b.getAttribute('aria-label'), ...r(b) }));
  const bar = nav?.parentElement;
  return {
    docW: document.documentElement.scrollWidth, winW: innerWidth,
    root: r(root), nav: r(nav), navText: nav ? [...nav.querySelectorAll('*')].filter((e) => vis(e) && e.children.length === 0).map((e) => e.textContent).join(' ') : null,
    btns,
    size: vis(document.querySelector('.ssg-pager-size')) ? r(document.querySelector('.ssg-pager-size')) : 'hidden',
    navOverflow: nav ? nav.scrollWidth > nav.clientWidth + 1 : null,
    barOverflow: bar ? bar.scrollWidth > bar.clientWidth + 1 : null,
    rootOverflowX: root ? root.scrollWidth > root.clientWidth + 1 : null,
    info: window.__grid?.getPageInfo(),
  };
});
(async () => {
  for (const [path, name, vp] of [
    ['/?page=3', 'mobile-default', { width: 390, height: 844 }],
    ['/band?page=3', 'mobile-band', { width: 390, height: 844 }],
    ['/custom-bar?page=3', 'mobile-custom', { width: 390, height: 844 }],
    ['/auto', 'mobile-auto', { width: 390, height: 844 }],
    ['/?page=3', 'land-default', { width: 844, height: 390 }],
    ['/auto', 'land-auto', { width: 844, height: 390 }],
  ]) {
    const { browser, page, logs } = await open({ viewport: vp, hasTouch: true, isMobile: true, dsf: 1 });
    await page.goto(BASE + path);
    await page.waitForTimeout(2500);
    const m = await measure(page);
    log(name, JSON.stringify(m));
    await shot(page, `${name}.png`);
    // tap next
    const next = page.getByRole('button', { name: 'Next page' });
    if (await next.count()) {
      const b = await next.first().boundingBox();
      if (b) { await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400); }
      log('  after tap next', JSON.stringify(await page.evaluate(() => window.__grid?.getPageInfo())));
    }
    const c = interesting(logs);
    if (c.length) log('  console:', c.join('\n  '));
    await browser.close();
  }
})();
