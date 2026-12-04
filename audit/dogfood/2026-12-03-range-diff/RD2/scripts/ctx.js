const { open, barText } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page, logs } = await open('/');
  const cell = (rk, ck) => page.locator(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  for (const mode of ['november', 'saved']) {
    await page.selectOption('[data-testid=mode]', mode);
    await sleep(300);
    if (mode === 'saved') { await cell('SKU-0002', 'qty').click(); await page.keyboard.type('7'); await page.keyboard.press('Enter'); await sleep(200); }
    const rk = mode === 'november' ? 'SKU-0016' : 'SKU-0002';
    await cell(rk, 'qty').click({ button: 'right' });
    await sleep(400);
    console.log(mode, 'lastCtx:', JSON.stringify(await page.evaluate(() => window.__lastCtx)), 'menu items:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()))));
    await page.keyboard.press('Escape');
    // キーボードの Shift+F10
    await cell(rk, 'qty').click();
    await page.keyboard.press('Shift+F10');
    await sleep(300);
    console.log(mode, 'Shift+F10 lastCtx:', JSON.stringify(await page.evaluate(() => window.__lastCtx)), 'menu:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()))));
    await page.keyboard.press('Escape');
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
