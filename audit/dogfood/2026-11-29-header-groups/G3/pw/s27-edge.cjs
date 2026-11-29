const L = require('./lib.cjs');
const motion = process.argv[2] || 'ghost';
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1000, height: 600 } });
  await page.selectOption('[data-testid="drag-motion"]', motion);
  const grid = await (await page.$('[role="grid"]')).boundingBox();
  for (const [label, targetX, hold] of [['右端の帯(32px の中)', grid.x + grid.width - 12, 1500], ['右端の少し内側(自動スクロール)', grid.x + grid.width - 50, 1500]]) {
    await page.reload(); await page.waitForSelector('.ssg-root'); await L.waitLoaded(page);
    await page.selectOption('[data-testid="drag-motion"]', motion);
    const g = await L.gripOf(page, 'contact');
    let ind, sp;
    await L.dragFrom(page, g, { x: targetX, y: g.y }, { beforeUp: async () => { await page.waitForTimeout(hold); ind = await L.indicator(page); sp = await page.evaluate(() => JSON.stringify(window.__grid.getScrollPosition())); await L.shot(page, `27-${motion}-${label.slice(0, 4)}`); } });
    console.log(`${label}: ind=${JSON.stringify(ind)} scroll=${sp} =>`, await L.order(page));
  }
  // グループ(配送)の掴み手を右端の帯へ
  await page.reload(); await page.waitForSelector('.ssg-root'); await L.waitLoaded(page);
  const gg = await L.groupGripOf(page, 'shipping');
  let ind;
  await L.dragFrom(page, gg, { x: grid.x + grid.width - 12, y: gg.y + 60 }, { beforeUp: async () => { await page.waitForTimeout(800); ind = await L.indicator(page); await L.shot(page, `27-${motion}-group-right-band`); } });
  console.log('配送のグループを右端の帯へ: ind=', JSON.stringify(ind), await L.order(page));
  console.log('   groups:', (await L.headerInfo(page)).map((x) => `${x.key}[${x.pane}]:${x.x}-${x.x + x.w}`).join(' '));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
