const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  // 1. Ctrl+Enter fill selection rows 50..59 start (mix of remote/work) plus holiday rows 0..5
  const ci = await page.evaluate(() => window.__app.grid().getColIndex('start'));
  await page.evaluate((ci) => { const g = window.__app.grid(); g.selectRange({ start: { row: 0, col: ci }, end: { row: 9, col: ci } }); g.focus(); }, ci);
  const before = await page.evaluate(() => window.__app.rows().slice(0, 10).map((r) => `${r.kind}:${r.start}`));
  await page.keyboard.type('9');
  await page.waitForTimeout(100);
  const st0 = await editorState(page);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__app.rows().slice(0, 10).map((r) => `${r.kind}:${r.start}`));
  out.push(`Ctrl+Enter: editor before=${JSON.stringify(st0)}\n  before=${JSON.stringify(before)}\n  after =${JSON.stringify(after)}`);
  out.push('selection after: ' + JSON.stringify(await page.evaluate(() => window.__app.grid().getSelection())));
  // Ctrl+Enter on approvedAt (datetime) with calendar: type 12/5 then Ctrl+Enter
  const ca = await page.evaluate(() => window.__app.grid().getColIndex('approvedAt'));
  await page.evaluate((c) => { const g = window.__app.grid(); g.selectRange({ start: { row: 0, col: c }, end: { row: 3, col: c } }); g.focus(); }, ca);
  await page.keyboard.type('12/5 1030');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out.push('Ctrl+Enter datetime: ' + JSON.stringify(await page.evaluate(() => window.__app.rows().slice(0, 4).map((r) => r.approvedAt))));
  // Ctrl+Enter on calendar date with day click? (click day commits only one)
  // 5. Delete on time/datetime
  const k = '2026-11-02-E1002';
  await clickCell(page, k, 'start'); await page.keyboard.press('Delete'); await page.waitForTimeout(100);
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('Delete'); await page.waitForTimeout(100);
  await clickCell(page, k, 'rest'); await page.keyboard.press('Delete'); await page.waitForTimeout(100);
  out.push(`Delete -> start=${JSON.stringify(await rowVal(page, k, 'start'))} approvedAt=${JSON.stringify(await rowVal(page, k, 'approvedAt'))} rest=${JSON.stringify(await rowVal(page, k, 'rest'))}`);
  // 17. ArrowUp on empty start
  await clickCell(page, k, 'start'); await page.keyboard.press('F2'); await page.keyboard.press('ArrowUp');
  out.push('empty start ArrowUp -> ' + JSON.stringify(await editorState(page)) + ' (now in Tokyo ' + await page.evaluate(() => new Date().toTimeString().slice(0, 5)) + ')');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  out.push('then Down x2 -> ' + JSON.stringify((await editorState(page)).value));
  await page.keyboard.press('Escape');
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('F2'); await page.keyboard.press('ArrowUp');
  out.push('empty approvedAt ArrowUp -> ' + JSON.stringify((await editorState(page)).value));
  await page.keyboard.press('Escape');
  await clickCell(page, k, 'rest'); await page.keyboard.press('F2'); await page.keyboard.press('ArrowUp');
  out.push('empty rest(list) ArrowUp -> ' + JSON.stringify((await editorState(page)).value));
  await page.keyboard.press('Escape');
  // 10. strict: paste 930 into start -> invalid, save blocked
  await page.evaluate((t) => navigator.clipboard.writeText(t), '930');
  await clickCell(page, k, 'start'); await page.keyboard.press('Control+v'); await page.waitForTimeout(150);
  const inv = await page.evaluate(() => window.__app.grid().getInvalidCells().map((c) => ({ rowKey: c.rowKey, col: c.columnKey, msg: c.message })));
  out.push('invalid cells: ' + JSON.stringify(inv));
  await page.locator(`[data-row-key="${k}"] [data-ssg-col-key="start"]`).first().hover();
  await page.waitForTimeout(900);
  out.push('tooltip: ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map((t) => t.textContent))));
  await shot(page, 'strict-invalid-tooltip');
  await page.click('[data-testid="save"]');
  await page.waitForTimeout(400);
  out.push('notifications: ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.mantine-Notification-root')].map((n) => n.innerText.replace(/\n/g, ' ')))));
  out.push('server calls: ' + await page.evaluate(() => window.__app.serverLog().length));
  // 20. a11y names
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const a11y = await page.evaluate(() => {
    const inp = document.querySelector('.ssg-cell-editor input');
    const d = document.querySelector('[role="dialog"]');
    const ti = d?.querySelector('input');
    const lab = ti && (ti.labels?.[0]?.textContent || (ti.getAttribute('aria-labelledby') && document.getElementById(ti.getAttribute('aria-labelledby'))?.textContent));
    return { cellInput: { role: inp?.getAttribute('role'), haspopup: inp?.getAttribute('aria-haspopup'), expanded: inp?.getAttribute('aria-expanded'), controls: inp?.getAttribute('aria-controls'), label: inp?.getAttribute('aria-label') }, dialog: d?.getAttribute('aria-label'), timeInput: { aria: ti?.getAttribute('aria-label'), lab, id: ti?.id } };
  });
  out.push('a11y datetime: ' + JSON.stringify(a11y));
  const snap = await page.locator('[role="dialog"]').ariaSnapshot().catch((e) => 'err ' + e.message);
  out.push('aria snapshot dialog:\n' + snap.split('\n').slice(0, 12).join('\n') + '\n...\n' + snap.split('\n').slice(-6).join('\n'));
  await page.keyboard.press('Escape');
  await clickCell(page, k, 'rest'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const a11y2 = await page.evaluate(() => { const inp = document.querySelector('.ssg-cell-editor input'); return { role: inp?.getAttribute('role'), haspopup: inp?.getAttribute('aria-haspopup'), expanded: inp?.getAttribute('aria-expanded'), controls: inp?.getAttribute('aria-controls'), ad: inp?.getAttribute('aria-activedescendant') }; });
  out.push('a11y list: ' + JSON.stringify(a11y2));
  await page.keyboard.press('Escape');
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
