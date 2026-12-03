const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const setClip = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t);
  const paste = async (id, col, text) => {
    await setClip(text);
    await (await cell(page, id, col)).click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(150);
    return (await row(page, id))[col];
  };
  const dts = ['12/5/2026 9:30', '12/5/2026 9:30 AM', '2026/12/5 9:30 AM', '2026-12-05 9:30 PM', '12/5/2026 21:30', '2026-12-05 09:30:00', '12/5 9:30', '2026年12月5日 9時30分', '2026-12-05 9時'];
  let id = 40;
  for (const t of dts) log('dt paste', JSON.stringify(t), '->', JSON.stringify(await paste(id++, 'approvedAt', t)));
  const ds = ['12/5/2026', '5/12/2026', '13/5/2026', '2026/12/5', '12/5', '2026年12月5日', '20261205', 'Dec 5, 2026', '2026.12.05'];
  for (const t of ds) log('date paste', JSON.stringify(t), '->', JSON.stringify(await paste(id++, 'date', t)));
  const ts = ['9:30 AM', '9:30:15', '21:30:00', '9:30a', '9am', '0930', '9：30'];
  for (const t of ts) log('time paste', JSON.stringify(t), '->', JSON.stringify(await paste(id++, 'time', t)));
  // typing in editor
  for (const t of ['12/5/2026 9:30 AM', '12/5/2026 21:30', '12/5/2026']) {
    await (await cell(page, 70, 'approvedAt')).click();
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const still = await page.evaluate(() => document.activeElement?.tagName === 'INPUT');
    log('dt typed', JSON.stringify(t), '->', JSON.stringify((await row(page, 70)).approvedAt), still ? 'STILL EDITING' : '');
    if (still) await page.keyboard.press('Escape');
  }
  for (const t of ['12/5/2026', '5/12/2026']) {
    await (await cell(page, 70, 'date')).click();
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    await page.keyboard.type(t);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const still = await page.evaluate(() => document.activeElement?.tagName === 'INPUT');
    log('date typed', JSON.stringify(t), '->', JSON.stringify((await row(page, 70)).date), still ? 'STILL EDITING' : '');
    if (still) await page.keyboard.press('Escape');
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
