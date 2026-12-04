// changedOnly・並べ替え・絞り込みと削除の行、飾りの位置
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?deco=all' });
  await sleep(800);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(500);
  const state = () => page.evaluate(() => {
    const chips = [...document.querySelectorAll('.ssg-bar-chip')].map((c) => c.textContent);
    const removed = [...document.querySelectorAll('.ssg-body-row--removed[data-pane="center"]')].map((r) => r.getAttribute('data-row-key'));
    const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((r) => r.getAttribute('data-row-key') + (r.classList.contains('ssg-body-row--removed') ? '(削)' : r.classList.contains('ssg-body-row--added') ? '(追)' : r.classList.contains('ssg-body-row--unsaved') ? '(変)' : ''));
    return { chips: chips.slice(0, 8), removed, rows: rows.slice(0, 30) };
  });
  // 飾りの位置の検査: 描いた枠と範囲のセルの四角
  const checkDeco = () => page.evaluate(() => {
    const bad = []; let checked = 0;
    for (const d of document.querySelectorAll('.ssg-range-decoration')) {
      const id = d.getAttribute('data-ssg-range-decoration');
      const [, code, key] = id.split(':');
      const cell = document.querySelector(`.ssg-body-row[data-row-key="${code}"]:not(.ssg-body-row--removed) [data-ssg-col-key="${key}"]`);
      if (!cell) continue; // 描かれていない行
      checked++;
      const a = d.getBoundingClientRect(), b = cell.getBoundingClientRect();
      if (Math.abs(a.left - b.left) > 1.5 || Math.abs(a.top - b.top) > 1.5 || Math.abs(a.width - b.width) > 1.5 || Math.abs(a.height - b.height) > 1.5) bad.push({ id, deco: [a.left, a.top, a.width, a.height].map(Math.round), cell: [b.left, b.top, b.width, b.height].map(Math.round) });
    }
    return { checked, bad: bad.slice(0, 5), badCount: bad.length };
  });
  console.log('import', JSON.stringify(await state()).slice(0, 600));
  await page.click('[data-testid=opt-changed-only]');
  await sleep(800);
  console.log('changedOnly', JSON.stringify(await state()));
  console.log('deco', JSON.stringify(await checkDeco()));
  await shot(page, '06-changed-only');
  // 単価の列の見出しを押して並べ替え
  const header = page.locator('.ssg-header-cell', { hasText: '単価' }).first();
  await header.click();
  await sleep(1200);
  console.log('sorted asc?', JSON.stringify(await state()));
  console.log('deco', JSON.stringify(await checkDeco()));
  await shot(page, '06-changed-only-sorted');
  await header.click();
  await sleep(1200);
  console.log('sorted desc?', JSON.stringify(await state()));
  console.log('deco', JSON.stringify(await checkDeco()));
  await shot(page, '06-changed-only-sorted-desc');
  // 全体フィルターに「靴下」
  const gf = page.locator('input[placeholder="グローバルフィルター"]');
  await gf.click();
  await page.keyboard.type('靴下');
  await sleep(1500);
  console.log('filter 靴下', JSON.stringify(await state()));
  console.log('deco', JSON.stringify(await checkDeco()));
  await shot(page, '06-filter');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
