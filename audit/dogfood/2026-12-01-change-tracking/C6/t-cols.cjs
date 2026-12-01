// columns から列を外したとき / visible: false / trackChanges の付け外し
const L = require('./lib.cjs');
const { launch, cell, checkMarks } = L;
const base = process.argv[2] || 'http://localhost:5626/';
(async () => {
  const { browser, page, logs } = await launch(`${base}?track=1&n=2000`);
  const log = (...a) => console.log(...a);
  const gc = () => page.evaluate(() => { const c = window.__c6.grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join(',')}`) }; });
  await cell(page, 1000001, 'note').scrollIntoViewIfNeeded();
  await cell(page, 1000001, 'note').dblclick(); await page.keyboard.type('要確認'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'channel').click(); await page.waitForTimeout(100);
  await cell(page, 1000003, 'note').dblclick(); await page.keyboard.type('返品あり'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('shown', JSON.stringify(await gc()), (await checkMarks(page)).problemCount);
  await page.getByLabel('備考の列').selectOption('removed'); await page.waitForTimeout(500);
  log('removed', JSON.stringify(await gc()), 'chip', await page.locator('.ssg-bar-chip--unsaved').textContent().catch(() => null), 'rowHeaderMarks', await page.locator('.ssg-row-header-cell--unsaved').count(), 'header?', await page.locator('.ssg-header-cell[data-ssg-col-key="note"]').count());
  await page.getByLabel('備考の列').selectOption('shown'); await page.waitForTimeout(500);
  await cell(page, 1000001, 'note').scrollIntoViewIfNeeded().catch(() => {});
  log('restored', JSON.stringify(await gc()), JSON.stringify(await checkMarks(page)));
  await page.getByLabel('備考の列').selectOption('hidden'); await page.waitForTimeout(500);
  log('hidden', JSON.stringify(await gc()), 'chip', await page.locator('.ssg-bar-chip--unsaved').textContent().catch(() => null), 'rowHeaderMarks', await page.locator('.ssg-row-header-cell--unsaved').count());
  await page.getByLabel('備考の列').selectOption('shown'); await page.waitForTimeout(500);
  // trackChanges を外す → 付け直す
  await page.getByTestId('track').uncheck(); await page.waitForTimeout(500);
  log('track off', JSON.stringify(await page.evaluate(() => ({ gc: window.__c6.grid.getChanges().rowCount, summary: window.__c6.summary, marks: document.querySelectorAll('.ssg-body-cell--unsaved').length, chip: document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null, hdr: document.querySelector('[data-testid="unsaved"]').textContent }))));
  await cell(page, 1000005, 'qty').click(); await page.keyboard.type('5'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.getByTestId('track').check(); await page.waitForTimeout(500);
  log('track on again', JSON.stringify(await gc()), JSON.stringify(await page.evaluate(() => ({ summary: window.__c6.summary, marks: document.querySelectorAll('.ssg-body-cell--unsaved').length, hdr: document.querySelector('[data-testid="unsaved"]').textContent }))));
  await cell(page, 1000006, 'qty').click(); await page.keyboard.type('6'); await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('edit after on', JSON.stringify(await gc()), JSON.stringify(await page.evaluate(() => ({ summary: window.__c6.summary, hdr: document.querySelector('[data-testid="unsaved"]').textContent }))));
  log('LOGS', logs.join('\n'));
  await browser.close();
})();
