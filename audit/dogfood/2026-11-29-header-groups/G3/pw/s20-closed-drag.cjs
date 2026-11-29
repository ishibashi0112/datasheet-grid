const L = require('./lib.cjs');
const motion = process.argv[2] || 'ghost';
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  await page.selectOption('[data-testid="drag-motion"]', motion);
  const reset = async () => {
    await page.reload(); await page.waitForSelector('.ssg-root'); await L.waitLoaded(page);
    await page.selectOption('[data-testid="drag-motion"]', motion);
    await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
    await page.waitForTimeout(300);
  };
  await reset();
  console.log('配送を閉じた:', await L.order(page));
  // メモを 顧客 と 配送(閉) の間へ
  {
    const g = await L.gripOf(page, 'memo');
    const sh = await L.groupBox(page, 'shipping');
    await L.dragFrom(page, g, { x: sh.x + 4, y: g.y });
    console.log('メモ → 顧客と配送(閉)の間:', await L.order(page));
  }
  await reset();
  // メモを 配送(閉) と 金額 の間へ
  {
    const g = await L.gripOf(page, 'memo');
    const m = await L.groupBox(page, 'money');
    await L.dragFrom(page, g, { x: m.x + 4, y: g.y });
    console.log('メモ → 配送(閉)と金額の間:', await L.order(page));
  }
  await reset();
  // 状態(閉じた配送で唯一見える列)を 会社名の前へ
  {
    const g = await L.gripOf(page, 'status');
    const c = await L.headerBox(page, 'company');
    let ind;
    await L.dragFrom(page, g, { x: c.x + 4, y: g.y }, { beforeUp: async () => { ind = await L.indicator(page); } });
    console.log('状態 → 会社名の前: ind', JSON.stringify(ind), await L.order(page));
  }
  await reset();
  // 閉じた配送のグループを 顧客の前へ
  {
    const g = await L.groupGripOf(page, 'shipping');
    const c = await L.groupBox(page, 'customer');
    await L.dragFrom(page, g, { x: c.x + 4, y: g.y + 60 });
    console.log('閉じた配送のグループ → 顧客の前:', await L.order(page));
    await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
    await page.waitForTimeout(300);
    console.log('  開いた後のグループ:', (await L.headerInfo(page)).map((x) => `${x.key}:${x.x}-${x.x + x.w}`).join(' '));
  }
  await reset();
  // 閉じた配送のグループを 左のペインへ(固定)
  {
    const g = await L.groupGripOf(page, 'shipping');
    const c = await L.headerBox(page, 'code');
    await L.dragFrom(page, g, { x: c.x + c.w - 10, y: g.y + 60 });
    console.log('閉じた配送のグループ → 左のペイン:', await L.order(page));
    await L.shot(page, `20-${motion}-closed-to-left`);
    await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
    await page.waitForTimeout(300);
    console.log('  開いた後:', await L.order(page), (await L.headerInfo(page)).map((x) => `${x.key}[${x.pane}]:${x.x}-${x.x + x.w}`).join(' '));
    await L.shot(page, `20-${motion}-closed-to-left-opened`);
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
