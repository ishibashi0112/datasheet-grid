const L = require('./lib.cjs');
const cfName = async (page) => JSON.stringify((await L.filters(page)).columnFilters.name ?? null);
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const clear = async () => { await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } })); await page.waitForTimeout(300); };
  const cases = {
    'click table': async () => page.mouse.click(700, 500),
    'click other field': async () => L.input(page, 'supplier').click(),
    'click outside grid': async () => page.mouse.click(700, 30),
    'click outside input': async () => page.locator('[data-testid="outside-input"] input, input[data-testid="outside-input"]').first().click(),
    'Tab': async () => page.keyboard.press('Tab'),
    'ArrowDown': async () => page.keyboard.press('ArrowDown'),
    'Escape': async () => page.keyboard.press('Escape'),
    'sort header click': async () => page.locator('.ssg-header-cell', { hasText: '在庫' }).first().click(),
  };
  for (const [label, act] of Object.entries(cases)) {
    await clear();
    await L.input(page, 'name').click();
    await page.keyboard.type('ナット', { delay: 20 });
    const t = Date.now();
    await act();
    await page.waitForTimeout(60);
    const immediate = await cfName(page);
    await L.settle(page, 700);
    console.log(label.padEnd(20), 'immediate', immediate, '| later', await cfName(page), '| field', JSON.stringify(await L.input(page, 'name').inputValue()), '| shown', (await L.counts(page)).shown, '| focus', (await L.activeInfo(page)).tag + ':' + ((await L.activeInfo(page)).aria || ''));
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
