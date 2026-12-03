const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = '2026-11-01-E1002';
  const info = () => page.evaluate(() => ({ active: document.activeElement?.className + '|' + document.activeElement?.getAttribute('aria-label'), cell: document.querySelector('.ssg-cell-editor input')?.value, selStart: document.querySelector('.ssg-cell-editor input')?.selectionStart, selEnd: document.querySelector('.ssg-cell-editor input')?.selectionEnd, time: document.querySelector('[role="dialog"] input')?.value }));
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('open:', JSON.stringify(await info()));
  await page.click('[role="dialog"] button[aria-label="2026-12-10"]'); await page.waitForTimeout(150);
  console.log('after day click:', JSON.stringify(await info()));
  await page.keyboard.type('14:00'); await page.waitForTimeout(150);
  console.log('typed 14:00:', JSON.stringify(await info()));
  await shot(page, 'dt-click-then-type', { clip: { x: 600, y: 160, width: 600, height: 400 } });
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  const st = await editorState(page);
  console.log('Enter ->', JSON.stringify(await rowVal(page, k, 'approvedAt')), 'open=', st.open, JSON.stringify(st.msgs));
  if (st.open) await page.keyboard.press('Escape');
  // Tab from cell input: into time input?
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  console.log('Tab from cell input ->', JSON.stringify(await info()), 'editorOpen=', (await editorState(page)).open, 'active=', JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
