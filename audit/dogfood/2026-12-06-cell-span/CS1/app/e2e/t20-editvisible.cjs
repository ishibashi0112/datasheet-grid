const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  await page.evaluate(() => window.__grid.scrollToRow(60, { align: 'start' })); await page.waitForTimeout(300);
  await page.mouse.wheel(0, 15); await page.waitForTimeout(300);
  const st0 = await page.evaluate(() => [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible')?.scrollTop);
  const p = await pt(page, 70, 'dept');
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(200);
  const st1 = await page.evaluate(() => [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible')?.scrollTop);
  pr('scrollTop before/after click', st0, st1, (await state(page)).active);
  await page.keyboard.type('a'); await page.waitForTimeout(300);
  const ed = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { tag: e.tagName, val: e.value, y: r.y, h: r.height }; });
  const st2 = await page.evaluate(() => [...document.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible')?.scrollTop);
  pr('editor', ed, 'scrollTop', st2);
  await shot(page, 't20-editor-visible-top');
  await page.keyboard.type('bc'); 
  const n = await logLen(page);
  await page.keyboard.press('Tab'); await page.waitForTimeout(300);
  pr('commit', (await logSince(page, n)).map((e) => ({ n: e.n, f: e.fields })), await state(page));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // F2 でも
  await page.evaluate(() => window.__grid.scrollToRow(100, { align: 'start' })); await page.waitForTimeout(300);
  const p2 = await pt(page, 110, 'team'); // 第三チーム 80..118
  await page.mouse.dblclick(p2.x, p2.y); await page.waitForTimeout(300);
  const ed2 = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { tag: e.tagName, val: e.value, y: r.y }; });
  pr('dblclick editor', ed2);
  await shot(page, 't20-dblclick');
  await page.keyboard.press('Escape');
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
