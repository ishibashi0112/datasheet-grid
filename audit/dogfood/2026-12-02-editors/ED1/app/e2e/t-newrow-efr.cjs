const { open, shot, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => window.__app.grid().focusNewRow()); await page.waitForTimeout(300);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); // kind
  await page.keyboard.press('F2'); await page.keyboard.press('End').catch(() => {});
  await page.locator('[role="option"]', { hasText: '有休' }).click(); await page.waitForTimeout(200);
  console.log('draft kind set:', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  // move to note via clicking
  const note = page.locator('[data-ssg-new-row] [data-ssg-col-key="note"]').first();
  await note.click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('note editor in draft:', JSON.stringify(await page.evaluate(() => ({ lb: !!document.querySelector('[role="listbox"]'), opts: [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent) }))));
  await shot(page, 'newrow-efr');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('rows:', await page.evaluate(() => window.__app.rows().length), JSON.stringify(await page.evaluate(() => window.__app.rows().at(-1))));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
