const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => { if (!sessionStorage.getItem('init')) { localStorage.clear(); sessionStorage.setItem('init', '1'); } }, viewport: { width: 1520, height: 800 } });
  const st = () => page.evaluate(() => JSON.stringify(window.__grid.getState()));
  const dump = async (label) => {
    const g = await L.headerInfo(page);
    console.log(label, await L.order(page));
    console.log('   groups:', g.map((x) => `${x.key}[${x.pane}] x=${x.x} w=${x.w}${x.cls.includes('closed') ? ' closed' : ''}`).join(' | '));
    console.log('   state:', await st());
    console.log('   events:', JSON.stringify(await page.evaluate(() => window.__events.splice(0))));
  };
  // 開閉のボタン
  const toggleGroup = async (key) => {
    const b = await L.groupBox(page, key);
    await page.mouse.move(b.x + 30, b.y + b.h / 2);
    await page.waitForTimeout(150);
    await page.click(`.ssg-col-group-cell[data-ssg-col-group="${key}"] .ssg-col-group-toggle`);
    await page.waitForTimeout(400);
  };
  await toggleGroup('shipping');
  await dump('配送を閉じる:');
  await L.shot(page, '11-shipping-closed');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('money', false));
  await page.waitForTimeout(300);
  await dump('金額を setColumnGroupOpen で閉じる:');
  await L.shot(page, '11-both-closed');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('customer', false));
  await page.evaluate(() => window.__grid.setColumnGroupOpen('nope', false));
  await page.waitForTimeout(300);
  // 列の並べ替え・固定・非表示・幅・ソート
  await L.pinVia(page, 'contact', '左に固定');
  {
    const g = await L.gripOf(page, 'memo');
    const addr = await L.groupBox(page, 'shipping');
    await L.dragFrom(page, g, { x: addr.x + 5, y: g.y });
  }
  // 幅: 会社名の右端を引く
  {
    const b = await L.headerBox(page, 'company');
    await L.dragFrom(page, { x: b.x + b.w - 2, y: b.y + b.h - 15 }, { x: b.x + b.w + 60, y: b.y + b.h - 15 });
  }
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'amount', direction: 'desc' }] }));
  await page.waitForTimeout(1500);
  await dump('いろいろ変えた後:');
  await L.shot(page, '11-changed');
  await page.click('[data-testid="save-state"]');
  await page.waitForTimeout(200);
  const saved = await page.evaluate(() => localStorage.getItem('g3-orders-grid-state'));
  console.log('saved:', saved);
  // 列のリセット
  await L.openColumnMenu(page, 'company');
  await page.click('[role="menu"] [role^="menuitem"]:has-text("列のリセット")');
  await page.waitForTimeout(800);
  await dump('列のリセット後:');
  await L.shot(page, '11-reset');
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('shipping', true); window.__grid.setColumnGroupOpen('money', true); });
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await page.waitForTimeout(1500);
  await dump('開いてソートを外した:');
  await page.click('[data-testid="apply-state"]');
  await page.waitForTimeout(1500);
  await dump('保存した表示に戻す:');
  await L.shot(page, '11-applied');
  // 再読み込みで戻す(initialState + restoreColumnsFromState)
  await page.reload();
  await page.waitForSelector('.ssg-root');
  await L.waitLoaded(page);
  await page.waitForTimeout(800);
  await dump('再読み込み後:');
  await L.shot(page, '11-reloaded');
  const q = await page.evaluate(() => window.__server.serverLog.filter((e) => e.kind === 'getRows').slice(0, 2).map((e) => JSON.stringify(e.detail.query)));
  console.log('最初の getRows の query:', q);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
