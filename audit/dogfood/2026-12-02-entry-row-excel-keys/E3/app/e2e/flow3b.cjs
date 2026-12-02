const { open, sleep, frames, changes, cell } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || 'http://localhost:5643/?rows=20');
  const settle = async () => { await frames(page, 3); await sleep(200); };
  const ev = (fn, a) => page.evaluate(fn, a);
  const st = async (label) => console.log(`[${label}]`, JSON.stringify(await ev(() => ({ len: window.__e3.rows().length, nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row') ?? null, last: window.__e3.rows().at(-1).code, hdr: document.querySelector('.ssg-row-header-cell--new')?.textContent }))));
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('del-1'); await page.keyboard.press('Tab'); await settle();
  await page.keyboard.press('Shift+Tab'); await settle();
  await page.keyboard.press('Delete'); await settle();
  await st('品番を書いてから Delete で空に');
  await page.keyboard.press('ArrowUp'); await settle();
  await st('↑ でほかの行へ');
  // 打ち直しで空に(Backspace)
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('bs-1'); await page.keyboard.press('Tab'); await settle();
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('F2');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace');
  await page.keyboard.press('Tab'); await settle();
  await st('F2 で消して Tab');
  await page.keyboard.press('ArrowUp'); await settle();
  await st('↑ でほかの行へ');
  await browser.close();
})();
