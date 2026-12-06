const { open, shot, verifyRendered, cellAtHeader, pagerClick } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=300&savefail=0`);
  await page.waitForFunction(() => window.__pg5.rows().length > 0);
  await page.waitForTimeout(500);
  const log = (...a) => console.log(...a);
  const st = () => page.evaluate(() => ({ page: window.__pg5.grid().getPageInfo().page, sel: JSON.stringify(window.__pg5.grid().getSelection()?.range), changes: window.__pg5.grid().getChanges().rows.map((r) => `${r.rowKey}:${r.columnKeys}`).join(',') }));
  // 3 ページ目の 103 行目のメモを直す
  await pagerClick(page, 'ページ 3');
  await page.waitForTimeout(300);
  let c = await cellAtHeader(page, 103, 'memo');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('窓側の席');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('after edit', JSON.stringify(await st()));
  // 1 ページ目へ
  await pagerClick(page, 'ページ 1');
  await page.waitForTimeout(300);
  log('page1', JSON.stringify(await st()));
  c = await cellAtHeader(page, 2, 'customer');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(300);
  log('after undo', JSON.stringify(await st()), JSON.stringify(await verifyRendered(page)));
  // 5 ページ目へ替えてから redo
  await pagerClick(page, 'ページ 5');
  await page.waitForTimeout(300);
  c = await cellAtHeader(page, 205, 'customer');
  await page.mouse.click(c.x, c.y);
  log('page5', JSON.stringify(await st()));
  await page.keyboard.press('Control+Shift+Z');
  await page.waitForTimeout(300);
  log('after redo (from p5)', JSON.stringify(await st()), JSON.stringify(await verifyRendered(page)));
  await shot(page, `t04-${mode}-after-redo.png`);
  // 同じページのまま undo → redo
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(300);
  log('undo again', JSON.stringify(await st()));
  await page.keyboard.press('Control+Y');
  await page.waitForTimeout(300);
  log('redo (ctrl+y) same page', JSON.stringify(await st()));
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE]')).join('\n'));
  await browser.close();
})();
