// タブレット(タッチ): 横のスワイプ、グループの見出しのタップ、開閉のボタンのタップ
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
async function swipe(page, cdp, from, to, steps = 10) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const state = (page) =>
  page.evaluate(() => {
    const sc = document.querySelector('.ssg-scroll-container');
    const bar = [...document.querySelectorAll('.ssg-root *')].find((e) => e.children.length === 0 && /範囲/.test(e.textContent || ''));
    const sel = [...document.querySelectorAll('[aria-selected="true"]')].length;
    return `scroll=${Math.round(sc.scrollLeft)},${Math.round(sc.scrollTop)} closed=${[...document.querySelectorAll('.ssg-col-group-cell--closed')].map((c) => c.dataset.ssgColGroup)} bar="${bar?.parentElement?.textContent?.replace(/\s+/g, ' ').trim()}" selectedCells=${sel}`;
  });
(async () => {
  const { browser, context, page, logs } = await open({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: false, init: resetOnce });
  const cdp = await context.newCDPSession(page);
  const sc = await box(page, '.ssg-scroll-container');
  console.log('0', await state(page));
  await swipe(page, cdp, { x: sc.x + 800, y: sc.y + 350 }, { x: sc.x + 400, y: sc.y + 352 });
  await page.waitForTimeout(600);
  await swipe(page, cdp, { x: sc.x + 800, y: sc.y + 350 }, { x: sc.x + 520, y: sc.y + 352 });
  await page.waitForTimeout(800);
  console.log('after swipe left', await state(page));
  await shot(page, '11-touch-swipe');
  // 週別工数の見出しをタップ(名前の位置)
  const wk = await page.evaluate(() => {
    const c = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="weekly"] .ssg-col-group-title').getBoundingClientRect();
    const p = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
    const hit = document.elementFromPoint(p.x, p.y);
    return { ...p, hit: hit && (hit.className + '|' + (hit.closest('[data-ssg-col-group]')?.dataset.ssgColGroup)) };
  });
  console.log('weekly title point', wk);
  await page.touchscreen.tap(wk.x, wk.y);
  await page.waitForTimeout(500);
  console.log('tap weekly header', await state(page));
  await shot(page, '11-touch-tap-group');
  // 1 月の開閉ボタンをタップ
  const jb = await (await page.$('.ssg-col-group-cell[data-ssg-col-group="jan"] button')).boundingBox();
  console.log('jan button', jb, await page.evaluate((b) => { const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return e && (e.tagName + '|' + e.closest('button')?.getAttribute('aria-label')); }, jb));
  await page.touchscreen.tap(jb.x + jb.width / 2, jb.y + jb.height / 2);
  await page.waitForTimeout(700);
  console.log('tap jan toggle', await state(page));
  await shot(page, '11-touch-tap-toggle');
  // グループの見出しの上でスワイプ(見出しの上から横へ動かせるか)
  const hdr = await box(page, '.ssg-col-group-cell[data-ssg-col-group="weekly"]');
  await swipe(page, cdp, { x: hdr.x + 300, y: hdr.y + 10 }, { x: hdr.x + 50, y: hdr.y + 12 });
  await page.waitForTimeout(600);
  console.log('swipe on group header', await state(page));
  // 列の見出しの上で縦にスワイプ → 何も起きないか
  await swipe(page, cdp, { x: sc.x + 600, y: sc.y + 400 }, { x: sc.x + 600, y: sc.y + 150 });
  await page.waitForTimeout(600);
  console.log('swipe up body', await state(page));
  await shot(page, '11-touch-after');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
