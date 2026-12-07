const { open, counts, filters, field } = require('./lib.cjs');
const settle = async (page) => { let last = -1; for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); const c = (await counts(page)).shown; if (c === last) return c; last = c; } return last; };
const align = (page) => page.evaluate(() => {
  const out = [];
  for (const f of document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')) {
    const key = f.getAttribute('data-ssg-header-filter-key');
    const h = [...document.querySelectorAll('.ssg-header-cell[data-col-key], .ssg-header-cell[data-ssg-col-key], .ssg-header-row .ssg-header-cell')].find((x) => x.getAttribute('data-col-key') === key || x.getAttribute('data-ssg-col-key') === key);
    const fr = f.getBoundingClientRect();
    const hr = h?.getBoundingClientRect();
    out.push(`${key}: field x=${Math.round(fr.x)} w=${Math.round(fr.width)} header x=${hr ? Math.round(hr.x) : '?'} w=${hr ? Math.round(hr.width) : '?'}`);
  }
  return out.join('\n');
});
(async () => {
  const { browser, page, logs } = await open('/orders', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dpr: 2 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/17-mobile.png' });
  console.log(await align(page));
  const hdr = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-cell')].slice(0, 12).map((h) => h.className + ' ' + JSON.stringify([...h.attributes].filter((a) => a.name.startsWith('data')).map((a) => a.name + '=' + a.value))).join('\n'));
  console.log(hdr);
  // tap customer field and type
  const cust = field(page, 'customer').locator('input');
  const b = await cust.boundingBox();
  console.log('customer field box', JSON.stringify(b));
  await page.touchscreen.tap(b.x + 20, b.y + b.height / 2);
  await page.waitForTimeout(300);
  console.log('focused after tap:', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.className));
  await page.keyboard.type('acme');
  console.log('after typing acme', await settle(page), JSON.stringify((await filters(page)).columnFilters.customer));
  await page.screenshot({ path: 'shots/17-mobile-typed.png' });
  // swipe horizontally on the body to scroll right
  const cdp = await page.context().newCDPSession(page);
  const swipe = async (x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await swipe(330, 500, 60, 500);
  await page.waitForTimeout(600);
  console.log('scroll after swipe on body:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getScrollPosition?.())));
  console.log('focused after swipe:', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.className));
  console.log(await align(page));
  await page.screenshot({ path: 'shots/17-mobile-scrolled.png' });
  // swipe on the filter row itself
  const fr = await page.locator('.ssg-header-filter-row').last().boundingBox();
  await swipe(330, fr.y + fr.height / 2, 60, fr.y + fr.height / 2);
  await page.waitForTimeout(600);
  console.log('scroll after swipe on filter row:', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getScrollPosition?.())));
  await page.screenshot({ path: 'shots/17-mobile-scrolled2.png' });
  console.log(await align(page));
  // tap the status choice button
  const st = field(page, 'status').locator('button').first();
  const sb = await st.boundingBox();
  if (sb) {
    await page.touchscreen.tap(sb.x + sb.width / 2, sb.y + sb.height / 2);
    await page.waitForTimeout(900);
    const pop = await page.locator('.ssg-filter-popover').boundingBox();
    console.log('status popover box', JSON.stringify(pop));
    await page.screenshot({ path: 'shots/17-mobile-status-popover.png' });
    await page.keyboard.press('Escape');
  } else console.log('status button not visible');
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
