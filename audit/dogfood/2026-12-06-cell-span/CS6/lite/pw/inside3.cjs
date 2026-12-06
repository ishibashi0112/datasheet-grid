const { chromium } = require('playwright');
const port = process.argv[2] || '5766';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForTimeout(800);
  const active = () => page.evaluate(() => window.__grid.getActiveCell());
  const sel = () => page.evaluate(() => JSON.stringify(window.__grid.getSelection()));
  const log = () => page.evaluate(() => window.__log.splice(0).filter((l) => l.name === 'onRowsChange').map((l) => JSON.stringify(l.data.changed)));
  const cell = (r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
  const clickAt = async (r, c) => { const b = await cell(r, c).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + 15); await page.waitForTimeout(100); };
  const res = {};
  const mode = process.argv[3] || 'C';
  if (mode === 'C') {
    await page.getByRole('button', { name: 'ページ 2', exact: true }).click();
    await page.waitForTimeout(200);
    await clickAt('s11', 'date');
    await page.locator('.ssg-pager-size-select').selectOption('20');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__grid.focus());
  } else if (mode === 'B') {
    await clickAt('s4', 'date');
    await page.evaluate(() => window.__grid.setCellValues(['s4', 's5', 's6'].map((rowKey) => ({ rowKey, columnKey: 'date', value: '2026-12-01' }))));
    await page.waitForTimeout(200);
    await log();
  } else {
    await clickAt('s4', 'date');
  }
  res.before = { active: await active(), sel: await sel() };
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  res.del = await log();
  res.after = { active: await active(), sel: await sel(), dates: await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane] [data-ssg-col-key="date"]')].slice(0, 14).map((e) => e.closest('[data-row-key]').getAttribute('data-row-key') + '=' + e.textContent)) };
  await page.locator('.ssg-root').first().screenshot({ path: `shots-in/del-${mode}.png` });
  await browser.close();
  console.log(JSON.stringify(res, null, 1));
})();
