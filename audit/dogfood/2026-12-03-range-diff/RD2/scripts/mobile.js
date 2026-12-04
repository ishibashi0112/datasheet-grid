// 幅 390px・タッチ: ▲ ▼ を押せるか・下部バーが収まるか
const { open, barText } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page, logs } = await open('/', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(600);
  await page.screenshot({ path: '../shots/mobile-initial.png' });
  const m = await page.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const bars = [...document.querySelectorAll('.ssg-bar-group')].map((g) => ({ rect: r(g), sw: g.scrollWidth, cw: g.clientWidth, text: g.textContent.slice(0, 80) }));
    const bottom = document.querySelector('.ssg-bar-diff-nav')?.closest('[class*="bar"]:not(.ssg-bar-group)') ?? document.querySelector('.ssg-bar-diff-nav')?.parentElement?.parentElement;
    return {
      docScrollW: document.scrollingElement.scrollWidth,
      root: r(document.querySelector('.ssg-root')),
      bottom: bottom && { cls: bottom.className, rect: r(bottom), sw: bottom.scrollWidth, cw: bottom.clientWidth, overflow: getComputedStyle(bottom).overflowX },
      groups: bars,
      nav: [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map(r),
      chip: r(document.querySelector('.ssg-bar-chip--diff')),
    };
  });
  console.log(JSON.stringify(m));
  console.log('pointer coarse:', await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'hover none:', await page.evaluate(() => matchMedia('(hover: none)').matches));
  const nav = page.locator('.ssg-bar-diff-nav-btn');
  const nb = await nav.nth(1).boundingBox();
  const stops = [];
  for (let i = 0; i < 4; i++) {
    await page.touchscreen.tap(nb.x + nb.width / 2, nb.y + nb.height / 2);
    await sleep(500);
    stops.push(JSON.stringify(await page.evaluate(() => window.__rd2.grid().getActiveCell())));
  }
  console.log('tap ▼ x4 ->', stops.join(' '));
  const pb = await nav.nth(0).boundingBox();
  await page.touchscreen.tap(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await sleep(500);
  console.log('tap ▲ ->', JSON.stringify(await page.evaluate(() => window.__rd2.grid().getActiveCell())));
  // アクティブセルは見えているか
  console.log('active cell visible:', JSON.stringify(await page.evaluate(() => { const a = document.querySelector('.ssg-body-cell--active'); if (!a) return null; const b = a.getBoundingClientRect(); const root = document.querySelector('.ssg-root').getBoundingClientRect(); return { cell: [b.left, b.top, b.right, b.bottom].map(Math.round), root: [root.left, root.top, root.right, root.bottom].map(Math.round) }; })));
  await page.screenshot({ path: '../shots/mobile-after-nav.png' });
  // 横に流して削除の行まで
  for (let i = 0; i < 6; i++) { await page.touchscreen.tap(nb.x + nb.width / 2, nb.y + nb.height / 2); await sleep(350); }
  await sleep(400);
  console.log('target row:', await page.evaluate(() => document.querySelector('.ssg-body-row--change-target')?.dataset.rowKey ?? null));
  await page.screenshot({ path: '../shots/mobile-removed.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
