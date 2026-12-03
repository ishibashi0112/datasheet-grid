const { open, rowVal, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const A = '2026-11-02-E1002', B = '2026-11-02-E1004';
  for (const col of ['approvedAt', 'start', 'rest', 'day']) {
    const a0 = await rowVal(page, A, col), b0 = await rowVal(page, B, col);
    await clickCell(page, A, col);
    await page.keyboard.press('Control+x');
    await page.waitForTimeout(150);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    await clickCell(page, B, col);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    out.push(`cut ${col}: clip=${JSON.stringify(clip)} A ${JSON.stringify(a0)}->${JSON.stringify(await rowVal(page, A, col))} B ${JSON.stringify(b0)}->${JSON.stringify(await rowVal(page, B, col))}`);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(200);
    out.push(`  undo: A=${JSON.stringify(await rowVal(page, A, col))} B=${JSON.stringify(await rowVal(page, B, col))}`);
  }
  // Ctrl+R: select start..end for A, copy start to end
  const cs = await page.evaluate(() => window.__app.grid().getColIndex('start'));
  const r = await page.evaluate((A) => window.__app.grid().getViewRowIndex(A), A);
  await page.evaluate(([r, c]) => { const g = window.__app.grid(); g.selectRange({ start: { row: r, col: c }, end: { row: r, col: c + 1 } }); g.focus(); }, [r, cs]);
  await page.keyboard.press('Control+r');
  await page.waitForTimeout(150);
  out.push(`Ctrl+R start->end: start=${await rowVal(page, A, 'start')} end=${await rowVal(page, A, 'end')}`);
  // Ctrl+R from approvedAt (datetime) to note(text): text should be 'YYYY-MM-DD HH:mm'
  const ca = await page.evaluate(() => window.__app.grid().getColIndex('approvedAt'));
  await page.evaluate(([r, c]) => { const g = window.__app.grid(); g.selectRange({ start: { row: r, col: c }, end: { row: r, col: c + 1 } }); g.focus(); }, [r, ca]);
  await page.keyboard.press('Control+r');
  await page.waitForTimeout(150);
  out.push(`Ctrl+R approvedAt->note: note=${JSON.stringify(await rowVal(page, A, 'note'))}`);
  // copy datetime then paste into date column
  await clickCell(page, A, 'approvedAt'); await page.keyboard.press('Control+c');
  await clickCell(page, A, 'day'); await page.keyboard.press('Control+v'); await page.waitForTimeout(150);
  out.push(`paste datetime text into date column: day=${JSON.stringify(await rowVal(page, A, 'day'))}`);
  // copy date into datetime column
  await page.keyboard.press('Control+z');
  await clickCell(page, A, 'day'); await page.keyboard.press('Control+c');
  await clickCell(page, A, 'approvedAt'); await page.keyboard.press('Control+v'); await page.waitForTimeout(150);
  out.push(`paste date text into datetime: approvedAt=${JSON.stringify(await rowVal(page, A, 'approvedAt'))}`);
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
