const { open, counts, filters, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  const nLog = () => page.evaluate(() => window.__hf2.filtersLog.length);
  const inp = field(page, 'customer').locator('input');
  await inp.click();
  const cdp = await page.context().newCDPSession(page);
  const base = await nLog();
  // composition: やまだ -> 山田, slow, with pauses longer than 300ms between composition updates
  for (const s of ['y', 'や', 'やm', 'やま', 'やまd', 'やまだ']) {
    await cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length });
    await page.waitForTimeout(400);
  }
  console.log('during composition: onFiltersChange calls', (await nLog()) - base, 'state', JSON.stringify((await filters(page)).columnFilters), 'value', await inp.inputValue());
  await cdp.send('Input.imeSetComposition', { text: '山田', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(400);
  console.log('converted (not committed): calls', (await nLog()) - base, JSON.stringify((await filters(page)).columnFilters));
  await cdp.send('Input.insertText', { text: '山田' });
  await page.waitForTimeout(100);
  console.log('committed +100ms: calls', (await nLog()) - base, JSON.stringify((await filters(page)).columnFilters));
  await page.waitForTimeout(400);
  console.log('committed +500ms: calls', (await nLog()) - base, JSON.stringify((await filters(page)).columnFilters), JSON.stringify(await counts(page)));
  // Enter during composition should not apply / not leave the field
  await cdp.send('Input.imeSetComposition', { text: 'しょ', selectionStart: 2, selectionEnd: 2 });
  await page.keyboard.press('Enter'); // Playwright Enter while composing - check state
  await page.waitForTimeout(400);
  console.log('Enter during composition: value', await inp.inputValue(), JSON.stringify((await filters(page)).columnFilters));
  await cdp.send('Input.insertText', { text: '商' });
  await page.waitForTimeout(500);
  console.log('after commit 商: value', await inp.inputValue(), JSON.stringify((await filters(page)).columnFilters), JSON.stringify(await counts(page)));

  // typing speed
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(500);
  let b = await nLog();
  await page.keyboard.type('northwind', { delay: 80 }); // fast
  await page.waitForTimeout(600);
  console.log('fast typing (80ms/char): calls', (await nLog()) - b, JSON.stringify((await filters(page)).columnFilters));
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(600);
  b = await nLog();
  await page.keyboard.type('contoso', { delay: 450 }); // slow
  await page.waitForTimeout(600);
  console.log('slow typing (450ms/char): calls', (await nLog()) - b, JSON.stringify((await page.evaluate(() => window.__hf2.filtersLog.slice(-8).map((f) => f.columnFilters.customer?.value)))));
  // Type then immediately sort via the column header menu? -> type then press another field before 300ms
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(500);
  await page.keyboard.type('wing');
  await field(page, 'note').locator('input').click(); // leave before 300ms
  await page.waitForTimeout(500);
  console.log('typed wing then clicked Note within 300ms:', JSON.stringify((await filters(page)).columnFilters), 'customer field', await inp.inputValue());
  // type into note, then call applyState before debounce fires
  await page.keyboard.type('gift');
  await page.evaluate(() => window.__hf2.grid.applyState({ filters: { columnFilters: { region: { kind: 'set', values: ['Japan'] } } } }));
  await page.waitForTimeout(600);
  console.log('typed gift then applyState(region only) before 300ms:', JSON.stringify((await filters(page)).columnFilters), 'note field', await field(page, 'note').locator('input').inputValue(), 'customer field', await inp.inputValue());
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
