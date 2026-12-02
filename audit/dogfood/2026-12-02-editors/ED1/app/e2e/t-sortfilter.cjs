const { open, shot, rowVal, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  // put a few odd values: raw string in approvedAt, null etc.
  await page.evaluate(() => window.__app.grid().applyRows((prev) => prev.map((r, i) => i === 3 ? { ...r, approvedAt: '12/5/2026 9:30', start: '930' } : i === 4 ? { ...r, start: '7:00' } : r), { undoable: false }));
  const viewCol = async (key, n = 8) => page.evaluate(([key, n]) => {
    const g = window.__app.grid();
    const out = [];
    // read via export data
    const data = g.getExportData({ scope: 'view' });
    const ci = data.columns.findIndex((c) => c.key === key);
    for (let i = 0; i < n; i++) out.push(data.rows[i]?.[ci]?.text ?? 'x');
    const last = data.rows.slice(-n).map((r) => r[ci]?.text);
    return { first: out, last, total: data.rows.length };
  }, [key, n]);
  // sort by start: click header
  const hdr = (key) => page.locator(`[role="columnheader"][data-ssg-col-key="${key}"]`).first();
  out.push('header count start: ' + await hdr('start').count());
  const box = await page.evaluate(() => { const h = [...document.querySelectorAll('[role="columnheader"]')].map((e) => `${e.getAttribute('data-ssg-col-key') ?? e.getAttribute('data-col-key')}|${e.textContent}`); return h; });
  out.push('headers: ' + JSON.stringify(box));
  console.log(out.join('\n'));
  out.length = 0;
  await hdr('start').click({ modifiers: ['Shift'] });
  await page.waitForTimeout(300);
  out.push('after header click sort state: ' + JSON.stringify(await page.evaluate(() => window.__app.grid().getState().sort)));
  out.push('state sort: ' + JSON.stringify(await page.evaluate(() => window.__app.grid().getState().sort)));
  out.push('start asc: ' + JSON.stringify(await viewCol('start')));
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'start', direction: 'desc' }] }));
  await page.waitForTimeout(300);
  out.push('start desc: ' + JSON.stringify(await viewCol('start')));
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'approvedAt', direction: 'asc' }] }));
  await page.waitForTimeout(300);
  out.push('approvedAt asc: ' + JSON.stringify(await viewCol('approvedAt')));
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'approvedAt', direction: 'desc' }] }));
  await page.waitForTimeout(300);
  out.push('approvedAt desc: ' + JSON.stringify(await viewCol('approvedAt')));
  await shot(page, 'sort-approved-desc');
  await page.evaluate(() => window.__app.grid().applyState({ sort: [] }));
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
