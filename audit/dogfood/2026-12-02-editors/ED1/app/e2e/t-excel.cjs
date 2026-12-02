const { open, shot, rowVal, editorState, clickCell, cellSel } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const keys = await page.evaluate(() => window.__app.rows().slice(50, 70).map((r) => `${r.id}|${r.kind}|${r.start}|${r.end}|${r.rest}|${r.approvedAt}`));
  out.push(keys.join('\n'));
  const k = '2026-11-02-E1001'; // row 51
  // Ctrl+; on date column
  await clickCell(page, k, 'day');
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  out.push('Ctrl+; day -> ' + JSON.stringify(await rowVal(page, k, 'day')));
  await clickCell(page, k, 'approvedAt');
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  out.push('Ctrl+; approvedAt -> ' + JSON.stringify(await rowVal(page, k, 'approvedAt')));
  const beforeStart = await rowVal(page, k, 'start');
  await clickCell(page, k, 'start');
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  out.push('Ctrl+; start -> ' + JSON.stringify(await rowVal(page, k, 'start')) + ' (before ' + beforeStart + ')');
  // Ctrl+; on rest (time list)
  await clickCell(page, k, 'rest');
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  out.push('Ctrl+; rest -> ' + JSON.stringify(await rowVal(page, k, 'rest')));
  // Ctrl+; on 備考(text) and on paid_leave note (select via editorForRow)
  await clickCell(page, k, 'note');
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  out.push('Ctrl+; note(text) -> ' + JSON.stringify(await rowVal(page, k, 'note')));
  // Ctrl+; in editing date editor (should do nothing)
  await clickCell(page, k, 'day');
  await page.keyboard.type('11');
  await page.keyboard.press('Control+;');
  const st = await editorState(page);
  out.push('Ctrl+; while editing day: editorOpen=' + st.open + ' value=' + st.value);
  await page.keyboard.press('Escape');
  // Ctrl+D: select start cells rows 51..60 (view idx 50..59) then Ctrl+D
  const ci = await page.evaluate(() => window.__app.grid().getColIndex('start'));
  const before = await page.evaluate(() => window.__app.rows().slice(50, 60).map((r) => r.start));
  await page.evaluate((ci) => window.__app.grid().selectRange({ start: { row: 50, col: ci }, end: { row: 59, col: ci } }), ci);
  await page.evaluate(() => window.__app.grid().focus());
  const lenBefore = await page.evaluate(() => window.__app.rowsChangeLog.length);
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__app.rows().slice(50, 60).map((r) => `${r.kind}:${r.start}`));
  const lenAfter = await page.evaluate(() => window.__app.rowsChangeLog.length);
  out.push('Ctrl+D start before=' + JSON.stringify(before) + '\n  after=' + JSON.stringify(after) + ' onRowsChange calls=' + (lenAfter - lenBefore));
  await shot(page, 'ctrl-d');
  // single row Ctrl+D (copy from above)
  const k2 = '2026-11-02-E1005';
  await clickCell(page, k2, 'end');
  const aboveEnd = await page.evaluate(() => window.__app.rows()[53].end);
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(150);
  out.push(`single Ctrl+D end: above=${aboveEnd} -> ${await rowVal(page, k2, 'end')}`);
  // Ctrl+Z
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  out.push('undo -> end=' + await rowVal(page, k2, 'end'));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  out.push('undo2 -> starts=' + JSON.stringify(await page.evaluate(() => window.__app.rows().slice(50, 60).map((r) => r.start))));
  // paste Excel formats into start (rows 52.. 2026-11-02-E1002 etc)
  const pasteRows = ['9:30:00', '9:30 AM', '5:45 PM', '17:45:00', '930', '09:30:15', '午前9時', ' 8:00 ', '0.375'];
  const ci2 = ci;
  // choose 9 work rows for start
  const workKeys = await page.evaluate(() => window.__app.rows().filter((r) => r.kind === 'work' || r.kind === 'remote').slice(100, 109).map((r) => r.id));
  for (let i = 0; i < pasteRows.length; i++) {
    const kk = workKeys[i];
    await page.evaluate((t) => navigator.clipboard.writeText(t), pasteRows[i]);
    await clickCell(page, kk, 'start');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    const invalid = await page.evaluate(([kk]) => { const c = document.querySelector(`[data-row-key="${kk}"] [data-ssg-col-key="start"]`); return c ? c.className : null; }, [kk]);
    out.push(`paste "${pasteRows[i]}" -> ${JSON.stringify(await rowVal(page, kk, 'start'))} cls=${invalid}`);
  }
  await shot(page, 'paste-time');
  // paste multi-row TSV from Excel with times and datetimes
  const tsv = '9:00\t18:00\t1:00\t\n9:15:00\t6:30 PM\t0:30\t\n';
  const wk = workKeys[0];
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsv);
  await clickCell(page, wk, 'start');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  const two = await page.evaluate((wk) => { const rs = window.__app.rows(); const i = rs.findIndex((r) => r.id === wk); return [rs[i], rs[i + 1]].map((r) => `${r.id}|${r.kind}|${r.start}|${r.end}|${r.rest}`); }, wk);
  out.push('paste TSV block ->\n  ' + two.join('\n  '));
  // paste datetime forms into approvedAt
  const dts = ['2026/12/5 9:30', '2026-12-05 09:30:00', '2026/12/5', '12/5/2026 9:30 AM', '2026-12-05T09:30:00Z', '2026-12-05T09:30', '2026年12月5日 9時30分', '45996.39583'];
  for (const t of dts) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t);
    await clickCell(page, wk, 'approvedAt');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    out.push(`paste dt "${t}" -> ${JSON.stringify(await rowVal(page, wk, 'approvedAt'))}`);
  }
  // paste dates into day
  for (const t of ['2026/12/5', '12/5', '2026年12月5日', '1205', 'R8.12.5']) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t);
    await clickCell(page, wk, 'day');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    out.push(`paste day "${t}" -> ${JSON.stringify(await rowVal(page, wk, 'day'))}`);
  }
  // copy TSV
  await page.evaluate(() => { const g = window.__app.grid(); g.selectRange({ start: { row: 0, col: g.getColIndex('day') }, end: { row: 2, col: g.getColIndex('note') } }); g.focus(); });
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  out.push('copied TSV:\n' + JSON.stringify(clip));
  // CSV export
  const csv = await page.evaluate(() => window.__app.grid().exportCsv({ scope: 'view' }).split('\n').slice(0, 3).join('\n'));
  out.push('CSV head:\n' + csv);
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
