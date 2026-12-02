const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  // make one change and save
  await (await cell(page, 1, 'memo')).click();
  await page.keyboard.type('m1');
  await page.keyboard.press('Enter');
  const nCols0 = await page.evaluate(() => window.__colsRef = null);
  await page.locator('[data-testid="save"]').click();
  // open attendees editor immediately and type
  await (await cell(page, 5, 'attendees')).click();
  await page.keyboard.type('sa');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  log('during save editor', JSON.stringify(await editorInfo(page)));
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Saved'));
  await page.waitForTimeout(1500);
  log('after refresh editor', JSON.stringify(await editorInfo(page)), 'popover', await page.locator('.ssg-select-editor-popover').count());
  const chips = await page.locator('.ssg-cell-editor-input--multi').innerText().catch(() => 'n/a');
  log('editor chips', JSON.stringify(chips));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('r5 attendees', JSON.stringify((await row(page, 5)).attendees));
  // calendar open during refresh
  await (await cell(page, 2, 'memo')).click();
  await page.keyboard.type('m2');
  await page.keyboard.press('Enter');
  await page.locator('[data-testid="save"]').click();
  await (await cell(page, 6, 'approvedAt')).click();
  await page.keyboard.press('Enter');
  await page.locator('.ssg-date-editor-popover [aria-label="2026-12-10"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Saved') && !document.querySelector('[data-testid="save"]').textContent.includes('…'));
  await page.waitForTimeout(1500);
  log('after refresh dt editor', JSON.stringify(await editorInfo(page)), 'cal', await page.locator('.ssg-date-editor-popover').count());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('r6 approvedAt', (await row(page, 6)).approvedAt);
  log('unsaved', await page.locator('[data-testid="unsaved"]').innerText());
  console.log(logs.join('\n'));
  await browser.close();
})();
