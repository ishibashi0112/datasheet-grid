// 並べ替え(Shift+見出し)と削除の行・飾り・changedOnly
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?deco=all' });
  await sleep(800);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(500);
  if (process.env.CO) { await page.click('[data-testid=opt-changed-only]'); await sleep(600); }
  const rowsInView = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')]
    .sort((a, b) => Number(a.getAttribute('data-row-index')) - Number(b.getAttribute('data-row-index')))
    .map((r) => `${r.getAttribute('data-row-index')}:${r.getAttribute('data-row-key')}${r.classList.contains('ssg-body-row--removed') ? '(削)' : ''}=${r.querySelector('[data-ssg-col-key="price"]')?.textContent}`));
  const checkDeco = () => page.evaluate(() => {
    const bad = []; let checked = 0;
    for (const d of document.querySelectorAll('.ssg-range-decoration')) {
      const id = d.getAttribute('data-ssg-range-decoration');
      const [, code, key] = id.split(':');
      const cell = document.querySelector(`.ssg-body-row[data-row-key="${code}"]:not(.ssg-body-row--removed) [data-ssg-col-key="${key}"]`);
      if (!cell) continue;
      checked++;
      const a = d.getBoundingClientRect(), b = cell.getBoundingClientRect();
      if (Math.abs(a.left - b.left) > 1.5 || Math.abs(a.top - b.top) > 1.5 || Math.abs(a.width - b.width) > 1.5 || Math.abs(a.height - b.height) > 1.5) bad.push({ id, deco: [a.left, a.top, a.width, a.height].map(Math.round), cell: [b.left, b.top, b.width, b.height].map(Math.round) });
    }
    return { checked, badCount: bad.length, bad: bad.slice(0, 3) };
  });
  const header = page.locator('.ssg-header-cell', { hasText: '単価' }).first();
  await page.keyboard.down('Shift'); await header.click(); await page.keyboard.up('Shift');
  await sleep(1500);
  console.log('sort1 chips', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].slice(0, 4).map((c) => c.textContent).join(' | ')));
  // 削除の行を探して周りを見る(baseline の値で並ぶはず)
  const removedKeys = await page.evaluate(() => {
    const b = window.__app.baseline(); const now = new Set(window.__app.rows().map((r) => r.code));
    return b.filter((r) => !now.has(r.code)).slice(0, 3).map((r) => ({ code: r.code, price: r.price }));
  });
  console.log('removed (baseline)', JSON.stringify(removedKeys));
  // 削除の行へ ▼ で行く
  for (let i = 0; i < 300; i++) {
    await page.evaluate(() => window.__app.grid().goToNextChange());
    const t = await page.evaluate(() => document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key'));
    if (t) { console.log('reached removed', t, 'after', i + 1); break; }
  }
  await sleep(500);
  const around = await rowsInView();
  const idx = around.findIndex((s) => s.includes('(削)'));
  console.log(around.slice(Math.max(0, idx - 3), idx + 4).join('\n'));
  console.log('deco', JSON.stringify(await checkDeco()));
  await shot(page, '07-sorted-removed' + (process.env.CO ? '-co' : ''));
  // 列の入れ替え相当: columns の順は props なので、横スクロールの後の飾り
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToCell(g.getActiveCell()?.row ?? 0, 9); });
  await sleep(600);
  console.log('deco after hscroll', JSON.stringify(await checkDeco()));
  console.log(logs.filter((l) => !/vite|DevTools|rangeDecorations/.test(l)).join('\n'));
  await browser.close();
})();
