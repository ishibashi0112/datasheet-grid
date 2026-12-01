const { open, shot, clickCell, cellText, cellBox, imeType, visibleOption } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const geo = () => page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover')?.getBoundingClientRect(); const i = document.querySelector('.ssg-cell-editor-input')?.getBoundingClientRect(); return { pop: p && [Math.round(p.left), Math.round(p.top), Math.round(p.bottom)], input: i && [Math.round(i.left), Math.round(i.top), Math.round(i.bottom)] }; });
  // 行 3 の展開
  const tb = await cellBox(page, 'IN-00003', '__ssg_detail_toggle__');
  await page.mouse.click(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await page.waitForTimeout(400);
  await shot(page, '18-detail-expanded');
  // 展開した行の設備を開く
  await clickCell(page, 'IN-00003', 'equipmentId', { dbl: true });
  await page.waitForTimeout(300);
  console.log('row3 (expanded) editor', await geo());
  await shot(page, '18b-detail-editor-above-card');
  // 一覧を開いたまま表をホイールでスクロール
  const g = await page.locator('main [role=grid]').boundingBox();
  await page.mouse.move(g.x + 700, g.y + 400);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(400);
  console.log('after grid wheel', await geo(), 'editor open', await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')), 'focus', await page.evaluate(() => document.activeElement?.className));
  await shot(page, '18c-wheel-while-open');
  await page.keyboard.press('Escape');
  await page.mouse.wheel(0, -500);
  await page.waitForTimeout(300);
  // カードの下の行
  await clickCell(page, 'IN-00004', 'equipmentId');
  await imeType(page, cdp, 'そうふうき', '送風機');
  await page.waitForTimeout(300);
  console.log('row4 (below card) editor', await geo());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('row4 value', await cellText(page, 'IN-00004', 'equipmentId'), 'active', await page.evaluate(() => window.__getGrid().getActiveCell()));
  // カードの textarea に入力(グリッドに奪われない)
  const ta = page.locator('main .detail-card textarea').first();
  await ta.click();
  await page.keyboard.type('ベルトの張り 要確認');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  console.log('note row3', await cellText(page, 'IN-00003', 'note'), 'focus', await page.evaluate(() => document.activeElement?.textContent));
  // 固定行の下(最上段の行)の設備を開いて、↑ で固定行の裏にいかないか
  await clickCell(page, 'IN-00001', 'equipmentId', { dbl: true });
  await page.waitForTimeout(300);
  console.log('row1 editor', await geo());
  await page.keyboard.press('Escape');
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
