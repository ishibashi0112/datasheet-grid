// dev(StrictMode)で一連の流れを通し、警告とエラーを集める
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?deco=200' });
  await sleep(1500);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 90000 });
  await sleep(500);
  for (const id of ['opt-original', 'opt-changed-only', 'opt-removed', 'opt-removed', 'opt-changed-only', 'opt-original']) { await page.click(`[data-testid=${id}]`); await sleep(700); }
  await page.selectOption('[data-testid=deco-mode]', 'all'); await sleep(800);
  await page.selectOption('[data-testid=deco-mode]', 'none'); await sleep(500);
  await page.selectOption('[data-testid=deco-mode]', 'all'); await sleep(800);
  for (let i = 0; i < 5; i++) { await page.locator('.ssg-bar-diff-nav-btn').nth(1).click(); await sleep(200); }
  await page.evaluate(() => window.__app.grid().scrollToRow(0)); await sleep(400);
  await page.locator('.ssg-body-row[data-row-key="P000002"] [data-ssg-col-key="stock"]').click();
  await page.keyboard.type('55'); await page.keyboard.press('Enter'); await sleep(500);
  await page.keyboard.press('Control+z'); await sleep(500);
  // 飾りの枠の上から押して編集(ポインタを受けないこと)
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('P000141'), { align: 'center' }); });
  await sleep(500);
  const lb = await page.locator('[data-ssg-range-decoration="fix:P000141:price"] .ssg-range-decoration-label').boundingBox();
  await page.mouse.dblclick(lb.x + lb.width / 2, lb.y + lb.height - 3); // 名札の下半分(セルの中)
  await sleep(400);
  const editing = await page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, value: a?.value, row: a?.closest('[data-row-key]')?.getAttribute('data-row-key') }; });
  console.log('dblclick on label -> focused', JSON.stringify(editing), 'active', JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())));
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__app.server.setFailRate(0));
  await page.click('[data-testid=save]');
  await page.waitForFunction(() => /保存しました/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 30000 });
  await sleep(1500);
  console.log('after save bar', await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent));
  // 差分が無い状態で ▼ とハンドル
  console.log('goToNextChange with no changes ->', await page.evaluate(() => window.__app.grid().goToNextChange()), 'buttons disabled', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((b) => b.disabled)));
  // markChangesSaved / applyRows asSaved の警告
  await page.evaluate(() => { const g = window.__app.grid(); g.markChangesSaved(); g.markChangesSaved(); g.applyRows(window.__app.rows(), { asSaved: true }); });
  await sleep(500);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
