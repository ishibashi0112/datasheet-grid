const L = require('./lib.cjs');
const url = 'http://localhost:5663/?rows=2000';
const mode = process.argv[2] ?? 'filter';
(async () => {
  const { browser, page, logs } = await L.open(url);
  if (mode === 'sort') await L.sortBy(page, 'メーカー', 'asc');
  if (mode === 'filter') { await page.locator('.ssg-bar--top input').click(); await page.keyboard.type('(株)'); await page.waitForTimeout(800); }
  await L.openReplace(page, '(株)', '株式会社', '[role=row] [data-ssg-col-key="name"]');
  const info = () => page.evaluate(() => {
    const cur = document.querySelector('.ssg-find-mark--current')?.closest('[data-row-key]');
    const sel = window.__rc3.handle().getSelection();
    const ac = sel?.activeCell ?? sel?.active ?? sel;
    const firstRows = [...document.querySelectorAll('[data-pane=center][data-row-index], [data-row-index]')].filter((r) => r.closest('[data-pane]')?.getAttribute('data-pane') !== 'left').slice(0, 0);
    const rowsByIndex = {}; for (const r of document.querySelectorAll('[data-row-index]')) rowsByIndex[r.getAttribute('data-row-index')] = r.getAttribute('data-row-key');
    return { count: document.querySelector('.ssg-find-bar-count')?.textContent, curRowIndex: cur?.getAttribute('data-row-index'), curKey: cur?.getAttribute('data-row-key'), sel: JSON.stringify(ac).slice(0, 120), view0to3: [0, 1, 2, 3].map((i) => rowsByIndex[i]).join(',') };
  });
  console.log('start', JSON.stringify(await info()));
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); console.log(`#${i + 1}`, JSON.stringify(await info())); }
  // ↓ で次へ、↑ で前へ
  const s = page.locator('.ssg-find-bar input[aria-label="検索文字列"]'); await s.click();
  await page.keyboard.press('Shift+Enter'); await page.waitForTimeout(200); console.log('Shift+Enter', JSON.stringify(await info()));
  await L.shot(page, `19b-${mode}`);
  await browser.close();
})();
