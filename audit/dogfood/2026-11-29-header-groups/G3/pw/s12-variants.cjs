const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1600, height: 700 } });
  const dump = async (label) => {
    const g = await L.headerInfo(page);
    console.log(label, await L.order(page));
    console.log('   groups:', g.map((x) => `${x.key}[${x.pane}] x=${x.x} w=${x.w} y=${x.y}${x.cls.includes('closed') ? ' closed' : ''}`).join(' | '));
    console.log('   closed:', JSON.stringify(await page.evaluate(() => window.__grid.getState().closedColumnGroups)));
    const newLogs = logs.splice(0).filter((l) => !l.includes('[vite]') && !l.includes('DevTools'));
    if (newLogs.length) console.log('   console:\n     ' + newLogs.join('\n     '));
  };
  await dump('標準:');
  for (const v of ['addColumn', 'removeColumn', 'renameKey', 'default', 'renameKey']) {
    await page.selectOption('[data-testid="variant"]', v);
    await page.waitForTimeout(800);
    await dump(v + ':');
    await L.shot(page, '12-' + v);
  }
  // 閉じた状態のまま差し替え
  await page.selectOption('[data-testid="variant"]', 'default');
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('shipping', false); window.__grid.setColumnGroupOpen('money', false); });
  await page.waitForTimeout(300);
  await dump('標準 + 配送と金額を閉じる:');
  await page.selectOption('[data-testid="variant"]', 'renameKey');
  await page.waitForTimeout(800);
  await dump('閉じたまま renameKey:');
  await L.shot(page, '12-closed-renameKey');
  await page.selectOption('[data-testid="variant"]', 'addColumn');
  await page.waitForTimeout(800);
  await dump('閉じたまま addColumn:');
  await L.shot(page, '12-closed-addColumn');
  await browser.close();
})();
