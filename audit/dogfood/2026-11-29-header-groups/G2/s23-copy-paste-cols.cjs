const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const view = async () => g("const d = grid.getExportData({ scope: 'view', includeLabelRows: true }); return { keys: d.columns.map(c => c.key), rows: d.rows.map(r => r.map(c => c.value)), kinds: d.rowKinds }");
  // click empty part of Q1 group header -> select Q1 cols; copy
  const q1 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q1"]').boundingBox();
  await page.mouse.click(q1.x + q1.width - 40, q1.y + q1.height / 2); await page.waitForTimeout(200);
  console.log('sel', JSON.stringify(await g('return grid.getSelection()')));
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('copied lines', clip.split(/\r?\n/).filter(Boolean).length);
  // unlock Q2 so Actual is editable
  await page.click('[data-testid="lock-q2"]'); await page.waitForTimeout(300);
  const q2 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"]').boundingBox();
  await page.mouse.click(q2.x + q2.width - 40, q2.y + q2.height / 2); await page.waitForTimeout(200);
  console.log('sel', JSON.stringify(await g('return grid.getSelection()')));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(600);
  const v = await view();
  const k = (n) => v.keys.indexOf(n);
  let mism = 0; const samples = [];
  v.rows.forEach((r, i) => {
    if (v.kinds[i] !== 'data') return;
    const ok = r[k('q2Budget')] === r[k('q1Budget')] && r[k('q2Actual')] === r[k('q1Actual')];
    if (!ok) { mism++; if (samples.length < 5) samples.push(`${i} ${r[k('account')]} q1=${r[k('q1Budget')]}/${r[k('q1Actual')]} q2=${r[k('q2Budget')]}/${r[k('q2Actual')]}`); }
  });
  console.log('rows where Q2 != Q1 after paste:', mism, samples);
  console.log('first rows', v.rows.slice(0, 4).map((r, i) => `${v.kinds[i]} ${r[k('account')] ?? r[0]} q1B=${r[k('q1Budget')]} q2B=${r[k('q2Budget')]}`).join('\n'));
  console.log('sel after paste', JSON.stringify(await g('return grid.getSelection()')));
  await shot('23-after-paste');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
