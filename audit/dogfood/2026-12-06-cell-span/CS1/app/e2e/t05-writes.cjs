const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  // A. チェックボックスの結合を Space(在籍 rows 5..12)
  let n = await logLen(page);
  await clickCell(page, 7, 'active', [], 0.5); // 結合の中を押す(チェックボックスでない所 = 中央より下にずらす)
  pr('A active', await state(page));
  await page.keyboard.press('Space'); await page.waitForTimeout(250);
  let l = await logSince(page, n); pr('A Space', l.map((e) => ({ n: e.n, fields: e.fields, ids: e.ids })));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
  l = await logSince(page, n); pr('A undo', l.map((e) => e.n));
  // チェックボックスそのものを押す
  n = await logLen(page);
  const box = await page.evaluate(() => { const cb = document.querySelector('.ssg-body-row[data-row-key="5"] [data-ssg-col-key="active"] input, .ssg-body-row[data-row-key="5"] [data-ssg-col-key="active"] [role=checkbox]'); if (!cb) return null; const r = cb.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, tag: cb.tagName }; });
  pr('A box', box);
  if (box) { await page.mouse.click(box.x, box.y); await page.waitForTimeout(250); }
  l = await logSince(page, n); pr('A click box', l.map((e) => ({ n: e.n, ids: e.ids })));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
  // B. Delete on dept merge (部署は必須 = reject) → 書かない
  n = await logLen(page);
  await clickCell(page, 10, 'dept');
  await page.keyboard.press('Delete'); await page.waitForTimeout(250);
  l = await logSince(page, n); pr('B Delete dept (reject)', l.map((e) => e.n));
  // C. Delete on team merge (rows 1..39, row1 = 部長) → 部長の行だけ空
  n = await logLen(page);
  await clickCell(page, 10, 'team');
  await page.keyboard.press('Delete'); await page.waitForTimeout(250);
  l = await logSince(page, n); pr('C Delete team', l.map((e) => ({ n: e.n, ids: e.ids, sample: e.sample })));
  await page.evaluate(() => window.__grid.scrollToRow(0)); await page.waitForTimeout(250);
  await shot(page, 't05-C-after-delete-team');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
  // D. 入力で空にする(team) → reject
  n = await logLen(page);
  await clickCell(page, 10, 'team');
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  const ed = await page.evaluate(() => ({ tag: document.activeElement.tagName, cls: document.activeElement.className, bubble: document.querySelector('[class*=invalid-bubble], [class*=error-bubble], [role=alert]')?.textContent }));
  l = await logSince(page, n); pr('D empty team commit', ed, l.map((e) => ({ n: e.n, ids: e.ids })));
  await shot(page, 't05-D-reject');
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
