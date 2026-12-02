// 入力行で 1 行足すたびの時間(Enter の keydown → 新しい行が描かれるまで)と、セルの確定の時間。本番ビルド
const { open } = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page } = await open(q);
  await page.evaluate(() => {
    window.__t = [];
    window.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const t0 = performance.now(); const n0 = window.__e5.rows().length; const code = document.querySelector('.ssg-cell-editor-input')?.value; const tick = () => { const n = window.__e5.rows().length; const shown = code && [...document.querySelectorAll('.ssg-body-row[data-pane=left] [data-ssg-col-key=code]')].some((c) => c.textContent === code); if (n > n0 && shown) window.__t.push(performance.now() - t0); else if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else window.__t.push(-1); }; requestAnimationFrame(tick); } }, true);
  });
  await page.click('#btn-add');
  for (let i = 0; i < 20; i++) { await page.keyboard.type(`perf-${i}`); await page.keyboard.press('Enter'); await page.waitForTimeout(120); }
  const t = await page.evaluate(() => window.__t);
  const s = [...t].sort((a, b) => a - b);
  console.log(q.padEnd(24), 'add x20: median', s[10].toFixed(1), 'ms, max', s.at(-1).toFixed(1), 'rows', await page.evaluate(() => window.__e5.rows().length));
  await browser.close();
})();
