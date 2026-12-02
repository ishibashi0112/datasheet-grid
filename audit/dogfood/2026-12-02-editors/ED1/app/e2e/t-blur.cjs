const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = '2026-11-01-E1002';
  const out = [];
  const targets = [
    ['header-empty', async () => page.mouse.click(600, 30)],
    ['global-filter', async () => page.click('input[placeholder="グローバルフィルター"]')],
    ['dark-toggle', async () => page.click('[data-testid="toggle-dark"]')],
  ];
  const cols = [
    ['start', '1000', '10:00'],
    ['day', '1115', '2026-11-15'],
    ['approvedAt', '12/3 1400', '2026-12-03T14:00'],
    ['note', 'テストabc', 'テストabc'],
  ];
  for (const [col, text, parsed] of cols) {
    for (const [tname, act] of targets) {
      const before = await rowVal(page, k, col);
      await clickCell(page, k, col);
      if (col === 'note') { await page.keyboard.press('F2'); await page.keyboard.press('Control+A'); await page.keyboard.insertText(text); }
      else await page.keyboard.type(text);
      await page.waitForTimeout(150);
      await act();
      await page.waitForTimeout(300);
      const after = await rowVal(page, k, col);
      const st = await editorState(page);
      out.push(`${col} "${text}" -> blur by ${tname}: before=${JSON.stringify(before)} after=${JSON.stringify(after)} editorOpen=${st.open} ${after === parsed ? '(committed)' : after === before ? '(cancelled)' : ''}`);
      if (tname === 'dark-toggle') { await page.click('[data-testid="toggle-dark"]'); await page.waitForTimeout(200); }
      await page.keyboard.press('Escape');
      // restore
      await page.evaluate(([k, col, before]) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === k ? { ...r, [col]: before } : r), { undoable: false }), [k, col, before]);
      await page.waitForTimeout(150);
    }
  }
  // invalid + blur
  for (const col of ['start', 'day', 'approvedAt']) {
    const before = await rowVal(page, k, col);
    await clickCell(page, k, col);
    await page.keyboard.type('zz9');
    await page.mouse.click(600, 30);
    await page.waitForTimeout(300);
    out.push(`${col} invalid "zz9" blur -> before=${JSON.stringify(before)} after=${JSON.stringify(await rowVal(page, k, col))}`);
  }
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
