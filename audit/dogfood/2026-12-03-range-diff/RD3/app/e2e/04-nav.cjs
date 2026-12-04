// ▲ ▼ で変更を回る: 着いた所が本当に変更か・時間
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: process.env.Q ?? '' });
  await sleep(1000);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(800);
  await page.evaluate(() => {
    window.__where = () => {
      const g = window.__app.grid();
      const ac = g.getActiveCell();
      const target = document.querySelector('.ssg-body-row--change-target');
      const rowEl = ac ? document.querySelector(`.ssg-body-row[data-row-index="${ac.row}"]`) : null;
      const key = rowEl?.getAttribute('data-row-key');
      const cellEl = ac && rowEl ? [...document.querySelectorAll(`.ssg-body-row[data-row-index="${ac.row}"] [aria-colindex]`)].find((c) => Number(c.getAttribute('aria-colindex')) === ac.col + 2) : null;
      return { ac, key, cellKey: cellEl?.getAttribute('data-ssg-col-key'), cellClass: cellEl?.className, rowClass: rowEl?.className, target: target ? { key: target.getAttribute('data-row-key'), idx: target.getAttribute('data-row-index'), cls: target.className } : null };
    };
  });
  const next = page.locator('.ssg-bar-diff-nav-btn').nth(1);
  const prev = page.locator('.ssg-bar-diff-nav-btn').nth(0);
  const out = [];
  for (let i = 0; i < 25; i++) {
    const t = Date.now();
    await next.click();
    await sleep(120);
    const w = await page.evaluate(() => window.__where());
    out.push({ i, ms: Date.now() - t, ...w });
  }
  for (const o of out) console.log(JSON.stringify(o));
  await shot(page, '04-nav-after-25');
  // 先頭から ▲ = 最後(表の末尾)へ
  await page.evaluate(() => window.__app.grid().selectCell(0, 1));
  await sleep(300);
  for (let i = 0; i < 4; i++) {
    const t = Date.now();
    await prev.click();
    await sleep(150);
    const w = await page.evaluate(() => window.__where());
    console.log('prev', i, Date.now() - t, JSON.stringify(w));
  }
  await shot(page, '04-nav-prev-wrap');
  // 削除の行を探す
  for (let i = 0; i < 400; i++) {
    const ok = await page.evaluate(() => window.__app.grid().goToNextChange());
    const w = await page.evaluate(() => window.__where());
    if (w.target) { console.log('removed target at step', i, JSON.stringify(w)); break; }
  }
  await sleep(300);
  await shot(page, '04-nav-removed');
  // 削除の行の後で ↓
  await page.keyboard.press('ArrowDown');
  await sleep(200);
  console.log('after ArrowDown', JSON.stringify(await page.evaluate(() => window.__where())));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
