const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 700 } });
  const dump = async (label) => {
    const g = await L.headerInfo(page);
    console.log(label, await L.order(page));
    console.log('   groups:', g.map((x) => `${x.key}[${x.pane}] "${x.text}" x=${x.x} w=${x.w} y=${x.y} ci=${x.colindex} cs=${x.colspan}`).join(' | '));
  };
  await L.pinVia(page, 'contact', '左に固定');
  await dump('担当者を左に固定:');
  await L.shot(page, '05-pin-contact-left');
  await L.pinVia(page, 'phone', '右に固定');
  await dump('電話を右に固定:');
  await L.shot(page, '05-pin-phone-right');
  // 横スクロール
  await page.evaluate(() => window.__grid.scrollToColumn ? 0 : 0);
  const scroller = await page.evaluate(() => { const el = [...document.querySelectorAll('.ssg-root *')].find((e) => e.scrollWidth > e.clientWidth + 50 && getComputedStyle(e).overflowX !== 'visible' && getComputedStyle(e).overflowX !== 'hidden' && getComputedStyle(e).overflowX !== 'clip'); return el ? el.className : null; });
  console.log('scroller:', scroller);
  const body = await page.$('.ssg-root [role="grid"]');
  const bb = await body.boundingBox();
  await page.mouse.move(bb.x + 600, bb.y + 400);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(150, 0); await page.waitForTimeout(100); }
  await page.waitForTimeout(500);
  await dump('横に 600px:');
  await L.shot(page, '05-pin-scrolled');
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(150, 0); await page.waitForTimeout(100); }
  await page.waitForTimeout(500);
  await dump('横に右端:');
  await L.shot(page, '05-pin-scrolled-end');
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(-150, 0); await page.waitForTimeout(50); }
  await page.waitForTimeout(500);
  // 固定を外す
  await L.pinVia(page, 'contact', '固定しない');
  await dump('担当者の固定を外す:');
  await L.pinVia(page, 'phone', '固定しない');
  await dump('電話の固定を外す:');
  await L.shot(page, '05-unpinned');
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
