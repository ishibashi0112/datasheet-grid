const { open, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=none&rows=20000' });
  await page.waitForFunction(() => /追加 \d+ 行/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  await page.click('[data-testid=opt-removed]'); // 削除の行を出さない
  await sleep(600);
  const r = await page.evaluate(async () => {
    const g = window.__app.grid();
    const out = { bar: document.querySelector('.ssg-bar-chip--diff')?.textContent, removedInDom: document.querySelectorAll('.ssg-body-row--removed').length };
    let hitRemoved = 0;
    for (let i = 0; i < 1200; i++) { g.goToNextChange(); await new Promise((r) => requestAnimationFrame(r)); if (document.querySelector('.ssg-body-row--change-target')) hitRemoved++; }
    out.hitRemoved = hitRemoved;
    return out;
  });
  console.log(JSON.stringify(r));
  // 全体フィルターで絞った中で ▼
  await page.click('[data-testid=opt-removed]');
  await page.locator('input[placeholder="グローバルフィルター"]').click();
  await page.keyboard.type('靴下');
  await sleep(1200);
  const r2 = await page.evaluate(async () => {
    const g = window.__app.grid(); const keys = [];
    g.selectCell(0, 1);
    for (let i = 0; i < 12; i++) { g.goToNextChange(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const a = g.getActiveCell(); const t = document.querySelector('.ssg-body-row--change-target'); keys.push(t ? t.getAttribute('data-row-key') + '(削)' : document.querySelector(`.ssg-body-row[data-row-index="${a.row}"]`)?.getAttribute('data-row-key')); }
    return keys;
  });
  console.log('filtered nav', r2.join(' '));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
