const { open, rowVal, clickCell, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const wk = '2026-11-02-E1002';
  const dts = ['12/5/2026 9:30', '12/5/2026 9:30:00', '12/5/2026 21:30', '2026/12/5 9:30 PM', '2026/12/5 9:30PM', '2026-12-05 9:30 pm', '2026/12/05 09:30:00 AM', '2026/12/5  9:30', '2026/12/5 9:30:15', '2026/12/5 24:00', '2026-12-05 9時30分', '2026/12/5 930'];
  for (const t of dts) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t);
    await clickCell(page, wk, 'approvedAt');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    out.push(`paste dt "${t}" -> ${JSON.stringify(await rowVal(page, wk, 'approvedAt'))}`);
  }
  // editor typing of same strings
  for (const t of ['2026/12/5 9:30 PM', '12/5 3pm', '12/5/2026 9:30 AM', '12/5 午後3時', '2026年12月5日 午後3時30分', '明日', 'today']) {
    await clickCell(page, wk, 'approvedAt');
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    await page.keyboard.insertText(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const st = await editorState(page);
    out.push(`type dt "${t}" -> ${JSON.stringify(await rowVal(page, wk, 'approvedAt'))} open=${st.open} ${JSON.stringify(st.msgs)}`);
    if (st.open) await page.keyboard.press('Escape');
  }
  // time paste variants
  for (const t of ['9:30 pm', '9:30PM', '09:30 午後', '午後9:30', '21:30:00.000', '9時半']) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t);
    await clickCell(page, wk, 'start');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    out.push(`paste time "${t}" -> ${JSON.stringify(await rowVal(page, wk, 'start'))}`);
  }
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
