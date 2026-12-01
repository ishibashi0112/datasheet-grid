const { open, editorState } = require('./lib.cjs');
const base = process.argv[2]; const tag = process.argv[3];
(async () => {
  const { browser, page } = await open(base + '?case=group');
  const cell = page.locator(`.ssg-body-row[data-pane=center][data-row-key="2"] [data-ssg-col-key="txt"]`).first();
  await cell.click();
  for (const t of ['a1', 'a2', 'a3', 'a4']) { await page.keyboard.type(t); await page.keyboard.press('Enter'); await page.waitForTimeout(100); }
  const rows = await page.evaluate(() => window.__rows.map(r => r.id + ':' + r.txt).join(' '));
  const groups = await page.evaluate(() => [...document.querySelectorAll('.ssg-group-toggle')].map(b => b.getAttribute('aria-expanded')).join(','));
  console.log(tag, rows, 'groups expanded:', groups);
  await browser.close();
})();
