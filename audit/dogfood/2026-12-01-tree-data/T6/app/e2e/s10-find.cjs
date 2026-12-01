// 10. 検索(find)は打っている途中の一致へも移って親を開く? 閉じた後に開いたままか
const { launch, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' });
  await page.evaluate(() => window.__grid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  const target = await page.evaluate(() => window.__rows.find((r) => r.employeeNo === '100610'));
  await page.locator('.ssg-body-row[data-pane="center"] [data-ssg-col-key="employeeNo"]').first().click();
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(200);
  const steps = [];
  for (const ch of '100610') {
    await page.keyboard.type(ch);
    await page.waitForTimeout(500);
    steps.push(await page.evaluate(() => ({ open: window.__openLog.length, rows: Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')) - 1, ac: window.__grid.getActiveCell()?.row, bar: document.querySelector('.ssg-find-bar')?.textContent?.replace(/\s+/g, ' ').slice(0, 60) })));
  }
  steps.forEach((s, i) => console.log(`「${'100610'.slice(0, i + 1)}」:`, JSON.stringify(s)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('Enter:', await page.evaluate(() => ({ open: window.__openLog.length, rows: Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')) - 1 })));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('閉じた後: 見える', await page.evaluate(() => Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')) - 1), 'アクティブセル', await page.evaluate(() => { const ac = window.__grid.getActiveCell(); return ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`)?.getAttribute('data-row-key'); }), '期待', target.id);
  console.log('開いた行:', JSON.stringify(await page.evaluate(() => window.__openLog.map((x) => x.rowKey))));
  await shot(page, 's10-find');
  await browser.close();
})();
