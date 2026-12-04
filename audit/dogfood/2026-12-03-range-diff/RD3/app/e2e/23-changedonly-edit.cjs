// changedOnly で変更のセルを baseline の値へ打ち直すと行が外れる: アクティブセルと続けての操作
const { open, shot, sleep } = require('./lib.cjs');
const where = (page) => page.evaluate(() => { const a = window.__app.grid().getActiveCell(); if (!a) return null; const r = document.querySelector(`.ssg-body-row[data-row-index="${a.row}"]`); return { ...a, key: r?.getAttribute('data-row-key') }; });
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' + (process.env.EXTRA || '') });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  await page.click('[data-testid=opt-changed-only]');
  await sleep(800);
  const b = await page.evaluate(() => window.__app.baseline().find((r) => r.code === 'P000155').stock);
  const cell = page.locator('.ssg-body-row[data-row-key="P000155"] [data-ssg-col-key="stock"]');
  await cell.click();
  console.log('before', JSON.stringify(await where(page)), await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')][0].textContent));
  await page.keyboard.type(String(b));
  await page.keyboard.press('Enter');
  await sleep(600);
  console.log('after Enter (P000155 back to baseline)', JSON.stringify(await where(page)), await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')][0].textContent), 'P000155 visible?', await page.evaluate(() => !!document.querySelector('.ssg-body-row[data-row-key="P000155"]')));
  await shot(page, '23-after');
  // 続けて打つ
  await page.keyboard.type('777');
  await page.keyboard.press('Enter');
  await sleep(500);
  const wrote = await page.evaluate(() => { const b = new Map(window.__app.baseline().map((r) => [r.code, r])); return window.__app.rows().filter((r) => r.stock === 777 && b.get(r.code)?.stock !== 777).map((r) => r.code); });
  console.log('typed 777 then Enter -> wrote into', JSON.stringify(wrote), JSON.stringify(await where(page)));
  await page.keyboard.press('Control+z'); await sleep(400);
  await page.keyboard.press('Control+z'); await sleep(600);
  console.log('after 2x undo', JSON.stringify(await where(page)), 'P000155 visible?', await page.evaluate(() => !!document.querySelector('.ssg-body-row[data-row-key="P000155"]')), await page.evaluate(() => window.__app.rows().find((r) => r.code === 'P000155').stock));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
