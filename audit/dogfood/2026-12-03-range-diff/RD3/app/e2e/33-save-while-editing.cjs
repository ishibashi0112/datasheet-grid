// 保存を待つ間にセルを編集中 → 保存が終わって baseline が替わる → 打ちかけは残るか・確定した値は差分になるか
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200&rows=20000' });
  await page.waitForFunction(() => /追加 \d+ 行/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '') && !/比べ/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  await page.evaluate(() => { window.__app.server.setFailRate(0); window.__app.server.setDelay(1500); });
  await page.click('[data-testid=save]');
  await sleep(100);
  const cell = page.locator('.ssg-body-row[data-row-key="P000005"] [data-ssg-col-key="name"]');
  await cell.dblclick();
  await page.keyboard.press('End');
  await page.keyboard.type('(打ちかけ)');
  await page.waitForFunction(() => /保存しました/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 10000 });
  await sleep(800);
  const mid = await page.evaluate(() => ({ active: document.activeElement?.tagName, value: document.activeElement?.value, bar: document.querySelector('.ssg-bar-chip--diff')?.textContent }));
  console.log('after save while editing', JSON.stringify(mid));
  await page.keyboard.press('Enter');
  await sleep(600);
  console.log('after Enter', await page.evaluate(() => ({ name: window.__app.rows().find((r) => r.code === 'P000005').name, base: window.__app.baseline().find((r) => r.code === 'P000005').name, bar: document.querySelector('.ssg-bar-chip--diff')?.textContent, changes: window.__app.grid().getChanges().rows.map((r) => [r.rowKey, r.columnKeys]) })).then(JSON.stringify));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
