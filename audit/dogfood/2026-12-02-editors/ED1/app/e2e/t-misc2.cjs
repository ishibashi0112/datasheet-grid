const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const k = '2026-11-02-E1002';
  // (a) raw '930' then F2 + Enter
  await page.evaluate((t) => navigator.clipboard.writeText(t), '930');
  await clickCell(page, k, 'start'); await page.keyboard.press('Control+v'); await page.waitForTimeout(150);
  await page.keyboard.press('F2'); await page.waitForTimeout(100);
  out.push('F2 on raw 930: ' + JSON.stringify(await editorState(page)));
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  out.push('  Enter -> ' + JSON.stringify(await rowVal(page, k, 'start')));
  // raw '09:30:15'
  await page.evaluate((t) => navigator.clipboard.writeText(t), '09:30:15');
  await clickCell(page, k, 'start'); await page.keyboard.press('Control+v'); await page.waitForTimeout(150);
  await page.keyboard.press('F2'); await page.waitForTimeout(100);
  out.push('F2 on raw 09:30:15: ' + JSON.stringify(await editorState(page)));
  await page.keyboard.press('ArrowUp');
  out.push('  ArrowUp -> ' + JSON.stringify((await editorState(page)).value));
  await page.keyboard.press('Escape');
  // (p) type back to original -> unsaved mark disappears
  const orig = await page.evaluate((k) => window.__app.grid().getChanges().rows.find((r) => r.rowKey === k)?.original?.start, k);
  out.push('orig start = ' + orig);
  await clickCell(page, k, 'start'); await page.keyboard.type(orig.replace(':', '')); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  out.push('typed back: start=' + await rowVal(page, k, 'start') + ' changes=' + JSON.stringify(await page.evaluate(() => window.__app.grid().getChanges().rows.map((r) => [r.rowKey, r.columnKeys]))));
  // (j) date-only value in datetime column
  await page.evaluate((k) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === k ? { ...r, approvedAt: '2026-12-01' } : r), { undoable: false }), k);
  await page.waitForTimeout(200);
  const txt = await page.evaluate((k) => document.querySelector(`[data-row-key="${k}"] [data-ssg-col-key="approvedAt"]`)?.textContent, k);
  out.push('date-only in datetime cell text: ' + JSON.stringify(txt));
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
  out.push('  copy: ' + JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.keyboard.press('F2'); await page.waitForTimeout(200);
  out.push('  F2: ' + JSON.stringify((await editorState(page)).value));
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  out.push('  Enter -> ' + JSON.stringify(await rowVal(page, k, 'approvedAt')));
  // datetime with seconds value from server
  await page.evaluate((k) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === k ? { ...r, approvedAt: '2026-12-01T09:30:45' } : r), { undoable: false }), k);
  await page.waitForTimeout(200);
  out.push('seconds value cell text: ' + JSON.stringify(await page.evaluate((k) => document.querySelector(`[data-row-key="${k}"] [data-ssg-col-key="approvedAt"]`)?.textContent, k)));
  await page.evaluate((k) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === k ? { ...r, approvedAt: '2026-12-01T00:30:00.000Z' } : r), { undoable: false }), k);
  await page.waitForTimeout(200);
  out.push('ISO Z value cell text: ' + JSON.stringify(await page.evaluate((k) => document.querySelector(`[data-row-key="${k}"] [data-ssg-col-key="approvedAt"]`)?.textContent, k)));
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('F2'); await page.waitForTimeout(200);
  out.push('  F2 on ISO Z: ' + JSON.stringify(await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return { v: document.querySelector('.ssg-cell-editor input')?.value, sel: [...(d?.querySelectorAll('[aria-pressed="true"]') ?? [])].map((b) => b.getAttribute('aria-label')), time: d?.querySelector('input')?.value }; })));
  await page.keyboard.press('Escape');
  // (f) calendar near bottom of viewport
  await page.evaluate(() => window.__app.grid().scrollToRow(200, { align: 'start' }));
  await page.waitForTimeout(300);
  const range = await page.evaluate(() => window.__app.grid().getVisibleRowRange());
  // pick last fully visible row: find rows by bounding box
  const lastKey = await page.evaluate(() => {
    const sc = document.querySelector('.ssg-scroll-container') || document.querySelector('.ssg-root');
    const rs = [...document.querySelectorAll('.ssg-body-row[data-pane="left"]')];
    const total = document.querySelector('.ssg-total-row, [class*="total-row"]');
    const limit = total ? total.getBoundingClientRect().top : window.innerHeight;
    let best = null, by = -1;
    for (const r of rs) { const b = r.getBoundingClientRect(); if (b.bottom <= limit && b.top > by) { by = b.top; best = r.getAttribute('data-row-key'); } }
    return best;
  });
  out.push('last visible key ' + lastKey + ' range ' + JSON.stringify(range));
  await clickCell(page, lastKey, 'approvedAt'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  const pos = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const r = d.getBoundingClientRect(); const c = document.querySelector('.ssg-cell-editor').getBoundingClientRect(); return { pop: [r.top, r.bottom], cell: [c.top, c.bottom], vh: window.innerHeight }; });
  out.push('popup pos near bottom: ' + JSON.stringify(pos));
  await shot(page, 'cal-near-bottom');
  await page.keyboard.press('Escape');
  await clickCell(page, lastKey, 'rest'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await shot(page, 'list-near-bottom');
  await page.keyboard.press('Escape');
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
