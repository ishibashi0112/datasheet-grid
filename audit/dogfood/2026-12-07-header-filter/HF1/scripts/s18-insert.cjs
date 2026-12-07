const L = require('./lib.cjs');
async function scenario(label, fn) {
  const { browser, page } = await L.open({ query: '?motion=off' });
  await fn(page);
  const r = await page.evaluate(() => ({
    filterName: document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="name"] input').value,
    filterPrice: document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="price"] input')?.value,
    active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className.slice(0, 40),
    editor: document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea')?.value ?? null,
    sel: String(document.getSelection()),
    state: JSON.stringify(window.__grid.getState().filters.columnFilters),
  }));
  console.log(label, JSON.stringify(r));
  await browser.close();
}
(async () => {
  await scenario('1 cell→type ナ', async (page) => { await page.mouse.click(260, 307); await page.keyboard.type('ナ'); await page.waitForTimeout(500); });
  await scenario('2 filter→↓→type ナ', async (page) => { await L.input(page, 'name').click(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200); await page.keyboard.type('ナ'); await page.waitForTimeout(500); });
  await scenario('3 filter→click cell→type ナ', async (page) => { await L.input(page, 'name').click(); await page.mouse.click(560, 343); await page.waitForTimeout(200); await page.keyboard.type('ナ'); await page.waitForTimeout(500); });
  await scenario('4 filter(price)→Esc→type ナ', async (page) => { await L.input(page, 'price').click(); await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.keyboard.type('ナ'); await page.waitForTimeout(500); });
  await scenario('5 grid outside input→click cell→type ナ', async (page) => { await page.locator('[data-testid="outside-input"] input, input[data-testid="outside-input"]').first().click(); await page.mouse.click(260, 343); await page.waitForTimeout(200); await page.keyboard.type('ナ'); await page.waitForTimeout(500); });
  await scenario('6 global filter→click cell→type ナ', async (page) => { await page.getByPlaceholder('グローバルフィルター').click(); await page.mouse.click(260, 343); await page.waitForTimeout(200); await page.keyboard.type('ナ'); await page.waitForTimeout(500); });
  await scenario('7 filter→↓→CDP IME', async (page) => {
    await L.input(page, 'name').click(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'な', selectionStart: 1, selectionEnd: 1 });
    await page.waitForTimeout(100);
    await cdp.send('Input.insertText', { text: 'ナ' });
    await page.waitForTimeout(500);
  });
})();
