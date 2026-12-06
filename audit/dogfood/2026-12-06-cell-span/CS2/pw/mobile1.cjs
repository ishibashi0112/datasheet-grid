const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const { browser, ctx, page, logs } = await open('/', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dsf: 2, wait: 1500 });
  const where = async () => page.evaluate((COLS) => {
    const g = window.__grid; const ac = g.getActiveCell(); const s = g.getSelection();
    const r = s.range ? `r${s.range.start.row + 1}${COLS[s.range.start.col]}:r${s.range.end.row + 1}${COLS[s.range.end.col]}` : JSON.stringify(s);
    return ac ? `active r${ac.row + 1} ${COLS[ac.col]} range=${r}` : 'none';
  }, COLS);
  const hit = async (x, y) => page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); const c = el?.closest('[role="gridcell"]'); return c ? `${c.closest('[data-row-key]')?.getAttribute('data-row-key')}/${c.getAttribute('data-ssg-col-key')} pane=${c.closest('[data-pane]')?.getAttribute('data-pane')} rs=${c.getAttribute('aria-rowspan')} cs=${c.getAttribute('aria-colspan')}` : el?.className?.toString().slice(0, 50); }, [x, y]);
  await page.screenshot({ path: 'shots/20-mobile.png' });
  const layout = await page.evaluate(() => [...document.querySelectorAll('[data-row-key="p001"] [data-ssg-col-key]')].map((el) => { const r = el.getBoundingClientRect(); return `${el.getAttribute('data-ssg-col-key')}@${Math.round(r.x)}w${Math.round(r.width)}(${el.closest('[data-pane]').getAttribute('data-pane')})`; }).join(' '));
  console.log('layout', layout);
  const header = await page.evaluate(() => { const r = document.querySelector('.ssg-body-cell').getBoundingClientRect(); return r.y; });
  console.log('first body cell y', header);
  // Team の結合を 3 か所タップ
  const teamBox = await page.evaluate(() => { const r = document.querySelector('[data-row-key="p001"] [data-ssg-col-key="team"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  console.log('team box', JSON.stringify(teamBox));
  for (const f of [0.05, 0.5, 0.97]) {
    const x = teamBox.x + teamBox.w / 2, y = teamBox.y + teamBox.h * f;
    console.log(' hit', f, await hit(x, y));
    await page.touchscreen.tap(x, y); await page.waitForTimeout(250);
    console.log('  ->', await where());
  }
  // 横にスワイプ(CDP のタッチ)
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    const steps = 12;
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
  };
  await swipe(330, 400, 120, 400);
  const sl = await page.evaluate(() => { const g = window.__grid; return JSON.stringify(g.getScrollPosition?.() ?? null); });
  console.log('after swipe left scroll', sl, await where());
  await page.screenshot({ path: 'shots/21-mobile-swiped.png' });
  await swipe(330, 400, 120, 400);
  await page.screenshot({ path: 'shots/22-mobile-swiped2.png' });
  // 横の結合をタップ(Trip Sapporo の行 7)
  const tb = await page.evaluate(() => { const el = document.querySelector('[data-row-key="p007"] [data-ssg-col-key="thu"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  console.log('trip box', JSON.stringify(tb));
  if (tb) {
    for (const xx of [Math.max(tb.x + 5, 170), Math.min(tb.x + tb.w - 5, 385)]) {
      console.log(' hit', await hit(xx, tb.y + tb.h / 2));
      await page.touchscreen.tap(xx, tb.y + tb.h / 2); await page.waitForTimeout(250);
      console.log('  ->', await where());
    }
  }
  // 縦スワイプ
  await swipe(250, 700, 250, 250);
  await page.screenshot({ path: 'shots/23-mobile-vswipe.png' });
  // 結合が上で切れている所をタップ
  const cut = await page.evaluate(() => { const els = [...document.querySelectorAll('[data-ssg-col-key="team"].ssg-body-cell--spanned')]; const body = document.querySelector('.ssg-body-cell').closest('[class*="scroll"]') ; return els.map((el) => { const r = el.getBoundingClientRect(); return { key: el.closest('[data-row-key]').getAttribute('data-row-key'), y: r.y, h: r.height, x: r.x, w: r.width, t: el.textContent }; }); });
  console.log('team spans now', JSON.stringify(cut));
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
