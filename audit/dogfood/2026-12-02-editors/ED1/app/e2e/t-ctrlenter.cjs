const { open, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const ci = await page.evaluate(() => window.__app.grid().getColIndex('start'));
  await page.evaluate((ci) => { const g = window.__app.grid(); g.selectRange({ start: { row: 1, col: ci }, end: { row: 10, col: ci } }); g.focus(); }, ci);
  const before = await page.evaluate(() => window.__app.rows().slice(1, 11).map((r) => `${r.kind}:${r.start}`));
  await page.keyboard.type('9');
  const st = await editorState(page);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__app.rows().slice(1, 11).map((r) => `${r.kind}:${r.start}`));
  console.log('editor', JSON.stringify(st), '\nbefore', JSON.stringify(before), '\nafter ', JSON.stringify(after));
  console.log('changes', JSON.stringify(await page.evaluate(() => window.__app.grid().getChanges().rows.map((r) => [r.rowKey, r.columnKeys]))));
  // time list Ctrl+Enter
  const cr = await page.evaluate(() => window.__app.grid().getColIndex('rest'));
  await page.evaluate((c) => { const g = window.__app.grid(); g.selectRange({ start: { row: 1, col: c }, end: { row: 10, col: c } }); g.focus(); }, cr);
  await page.keyboard.press('F2');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  console.log('rest after Ctrl+Enter from list:', JSON.stringify(await page.evaluate(() => window.__app.rows().slice(1, 11).map((r) => `${r.kind}:${r.rest}`))));
  // calendar Ctrl+Enter with day click? : open calendar on day col range, click day -> only single?
  const cd = await page.evaluate(() => window.__app.grid().getColIndex('day'));
  await page.evaluate((c) => { const g = window.__app.grid(); g.selectRange({ start: { row: 1, col: c }, end: { row: 3, col: c } }); g.focus(); }, cd);
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  await page.click('[role="dialog"] button[aria-label="2026-11-15"]');
  await page.waitForTimeout(200);
  console.log('day after click in range:', JSON.stringify(await page.evaluate(() => window.__app.rows().slice(1, 4).map((r) => r.day))));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
