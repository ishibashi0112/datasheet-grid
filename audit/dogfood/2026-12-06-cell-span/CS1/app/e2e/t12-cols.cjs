const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const spans = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 8).map((el) => `${el.getAttribute('data-ssg-col-key')}:${el.closest('[data-row-key]').getAttribute('data-row-key')}x${el.getAttribute('data-ssg-row-span')}@${el.closest('[data-pane]').getAttribute('data-pane')}`).join(' '));
  await clickCell(page, 5, 'team');
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem],[role=menuitemradio]')].map((e) => e.textContent.trim()));
  pr('menu', items);
  await shot(page, 't12-menu');
  // 列の固定 → 左
  const pin = await page.$('[role=menuitem]:has-text("列の固定")');
  if (pin) { await pin.click(); await page.waitForTimeout(300); const sub = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem],[role=menuitemradio]')].map((e) => e.textContent.trim())); pr('submenu', sub); const left = await page.$('[role=menuitemradio]:has-text("左")'); if (left) { await left.click(); await page.waitForTimeout(400); } }
  pr('after pin team left', await spans(), await state(page));
  await shot(page, 't12-team-pinned');
  // 部署を隠す
  await clickCell(page, 5, 'dept');
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400);
  const hide = await page.$('[role=menuitem]:has-text("列を隠す")');
  if (hide) { await hide.click(); await page.waitForTimeout(400); }
  pr('after hide dept', await spans(), await state(page));
  await shot(page, 't12-dept-hidden');
  // チームを直す: 部署が隠れていてもチームの結合が同じか
  let n = await logLen(page);
  await clickCell(page, 10, 'team');
  pr('sel team after hide', await state(page));
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業1'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  pr('edit', (await logSince(page, n)).map((e) => ({ n: e.n, f: e.fields })));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // 在籍を部署の位置へ動かす(列の並び)を applyState で(列の並び替え)
  const cols = await page.evaluate(() => window.__grid.getState().columnOrder);
  pr('order', cols);
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
