const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const bar = () => page.evaluate(() => document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' '));
  await clickCell(page, 2, 'name');
  await page.keyboard.press('Control+f'); await page.waitForTimeout(200);
  await page.keyboard.type('営業部'); await page.waitForTimeout(800);
  pr('find 営業部', await bar(), await state(page));
  const marks = await page.evaluate(() => document.querySelectorAll('mark.ssg-find-mark').length);
  pr('marks visible', marks);
  await shot(page, 't09-find');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  pr('Enter next', await bar(), (await state(page)).active);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  pr('Enter next2', await bar(), (await state(page)).active);
  // 第一チームを探す
  await page.keyboard.press('Control+a'); await page.keyboard.type('第一チーム'); await page.waitForTimeout(800);
  pr('find 第一チーム', await bar());
  // 置換: Ctrl+H
  await page.keyboard.press('Control+h'); await page.waitForTimeout(300);
  pr('focus', await page.evaluate(() => ({ tag: document.activeElement.tagName, ph: document.activeElement.placeholder, label: document.activeElement.getAttribute('aria-label') })));
  await shot(page, 't09-replace-open');
  const inputs = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar input')].map((i) => ({ ph: i.placeholder, label: i.getAttribute('aria-label'), v: i.value })));
  pr('inputs', inputs);
  // 置換後の欄
  const repl = await page.$$('.ssg-find-bar input');
  await repl[1].click(); await page.keyboard.type('第1チーム');
  let n = await logLen(page);
  // 置換(1 つ)
  await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  let l = await logSince(page, n);
  pr('replace next', await bar(), l.map((e) => ({ n: e.n, ids: e.ids.length > 6 ? `${e.ids[0]}..${e.ids.at(-1)} (${e.ids.length})` : e.ids, f: e.fields })));
  // すべて置換
  n = await logLen(page);
  const btns = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar button')].map((b) => b.textContent + '|' + b.getAttribute('aria-label')));
  pr('buttons', btns);
  const allBtn = await page.$('.ssg-find-bar button:has-text("すべて置換")');
  await allBtn.click(); await page.waitForTimeout(1500);
  l = await logSince(page, n);
  pr('replace all', await bar(), l.map((e) => ({ n: e.n, f: e.fields })));
  const after = await page.evaluate(() => { const rows = window.__rows(); return { first: rows.filter((r) => r.team === '第一チーム').length, one: rows.filter((r) => r.team === '第1チーム').length, firstRetired: rows.filter((r) => r.team === '第一チーム' && !r.active).length }; });
  pr('after replace all', after);
  await shot(page, 't09-replace-all');
  // 元に戻す 1 回で戻るか
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await clickCell(page, 2, 'name');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  pr('undo1', await page.evaluate(() => { const rows = window.__rows(); return { first: rows.filter((r) => r.team === '第一チーム').length, one: rows.filter((r) => r.team === '第1チーム').length }; }));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
