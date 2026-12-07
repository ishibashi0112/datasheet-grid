const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar, cellBox } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  let n = await logLen(page);
  const b = await rightClick(page, 'part-2', 'name');
  await clickMenu(page, 'メモを追加');
  await page.waitForTimeout(400);
  const dlg = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return d ? { html: d.outerHTML.slice(0, 2500), rect: d.getBoundingClientRect().toJSON(), active: document.activeElement?.tagName + '.' + document.activeElement?.className, label: d.getAttribute('aria-label'), labelledby: d.getAttribute('aria-labelledby') } : null;
  });
  console.log('cell', b, '\ndialog', JSON.stringify(dlg, null, 1));
  await page.screenshot({ path: '../shots/13-note-editor.png' });
  await page.keyboard.type('検品で傷あり');
  await page.keyboard.press('Enter');
  await page.keyboard.type('返品予定');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('閉じた?', await page.evaluate(() => !document.querySelector('[role="dialog"]')), 'フォーカス', await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.getAttribute('role')));
  console.log('log', JSON.stringify(await logSince(page, n), null, 0));
  const cellInfo = await page.evaluate(() => { const c = document.querySelector('[aria-label="部品の在庫"] [data-row-key="part-2"] [data-ssg-col-key="name"]'); return { cls: c.className, desc: c.getAttribute('aria-description') }; });
  console.log('セル', cellInfo);
  // ツールチップ
  const cb = await cellBox(page, 'part-2', 'name');
  await page.mouse.move(cb.x + cb.width - 6, cb.y + 6);
  await page.waitForTimeout(900);
  console.log('tooltip', await page.evaluate(() => document.querySelector('.ssg-tooltip')?.textContent));
  await page.screenshot({ path: '../shots/14-note-tooltip.png' });
  await page.waitForTimeout(1200);
  console.log('server', JSON.stringify(await page.evaluate(() => window.__mn1.serverLog.slice(-1))));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
