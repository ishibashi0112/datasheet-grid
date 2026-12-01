const { open, shot, clickCell, cellText, partQueryFor, imeType } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const act = () => page.evaluate(() => { const a = document.activeElement; return `${a?.className?.toString().slice(0,24)} val=${a?.value ?? ''}`; });
  const pop = () => page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.textContent?.slice(0, 50) ?? '(なし)');
  const ac = () => page.evaluate(() => JSON.stringify(window.__getGrid().getActiveCell()));
  const set = (s) => page.evaluate((s) => Object.assign(window.__serverSettings, s), s);
  const cases = [
    ['D 普通', { delayMs: 2500, fail: false, empty: false }, null],
    ['E 失敗', { delayMs: 2500, fail: true, empty: false }, null],
    ['F 空', { delayMs: 2500, fail: false, empty: true }, null],
    ['G 待ち中に Esc', { delayMs: 2500, fail: false, empty: false }, 'Escape'],
    ['H 待ち中に別のセル', { delayMs: 2500, fail: false, empty: false }, 'click'],
    ['I 待ち中に Tab', { delayMs: 2500, fail: false, empty: false }, 'Tab'],
    ['J 待ち中に打ち足す', { delayMs: 2500, fail: false, empty: false }, 'type'],
  ];
  let rowNo = 1;
  for (const [name, s, interrupt] of cases) {
    rowNo++;
    const key = `IN-${String(rowNo).padStart(5, '0')}`;
    await set(s);
    const eq = await cellText(page, key, 'equipmentId');
    const [kana, text] = partQueryFor(eq);
    await clickCell(page, key, 'partId');
    const before = await cellText(page, key, 'partId');
    const n0 = await page.evaluate(() => window.__rowsChanges.length);
    await imeType(page, cdp, kana, text);
    await page.waitForTimeout(60);
    await page.keyboard.press(interrupt === 'Tab' ? 'Tab' : 'Enter');
    await page.waitForTimeout(200);
    const mid = `${await pop()} / ${await act()} / ${await ac()}`;
    if (interrupt === 'Escape') await page.keyboard.press('Escape');
    if (interrupt === 'click') await clickCell(page, 'IN-00001', 'note');
    if (interrupt === 'type') await page.keyboard.type('x');
    await page.waitForTimeout(3200);
    console.log(name, `[${eq} q=${text}]`, '| before', JSON.stringify(before), '| mid', mid, '\n    after', JSON.stringify(await cellText(page, key, 'partId')), '| pop', await pop(), '|', await act(), '| active', await ac(), '| changes', (await page.evaluate(() => window.__rowsChanges.length)) - n0);
    if (await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover'))) await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
