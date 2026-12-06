// 2 ページ目で Ctrl+A → Ctrl+C(行数)→ Delete(書いた行)→ Ctrl+Z → 保存の中身
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5684' });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  await page.goto('http://localhost:5684/');
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  await page.locator('.app > .grid-wrap .ssg-pager-button--page[aria-label="ページ 2"]').click();
  await page.waitForTimeout(300);
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0025' }).first().click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  const lines = clip.replace(/\r?\n$/, '').split(/\r?\n/);
  console.log('Ctrl+A Ctrl+C lines:', lines.length, 'first:', lines[0], 'last:', lines[lines.length - 1]);
  console.log('selection:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getSelection())));
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  const ch = await page.evaluate(() => window.__pg4.rowsChanges.slice(-1)[0]);
  console.log('Delete changed:', ch.changedIds.length, ch.changedIds[0], '..', ch.changedIds[ch.changedIds.length - 1]);
  console.log('invalid cells:', await page.evaluate(() => window.__pg4.main.current.getInvalidCells().length), 'changes:', await page.evaluate(() => window.__pg4.main.current.getChanges().rowCount));
  await page.screenshot({ path: 'shots/43-ctrla-delete.png' });
  // 別のページへ移ってから Ctrl+Z
  await page.locator('.app > .grid-wrap .ssg-pager-button--page[aria-label="ページ 4"]').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__pg4.main.current.focus());
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('after undo: page', await page.evaluate(() => window.__pg4.main.current.getPageInfo().page), 'changes:', await page.evaluate(() => window.__pg4.main.current.getChanges().rowCount), 'selection:', JSON.stringify(await page.evaluate(() => window.__pg4.main.current.getSelection())));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
