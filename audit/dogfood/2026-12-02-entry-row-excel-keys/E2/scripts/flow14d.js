const { open, reset, state, cellR } = require('./lib');
(async () => {
  for (const variant of ['as-before', 'no-prior-paste', 'wait-after-click']) {
    await reset('never');
    const { browser, page } = await open({});
    const k = page.keyboard;
    await page.evaluate(() => navigator.clipboard.writeText('SENTINEL'));
    if (variant !== 'no-prior-paste') {
      await (await cellR(page, 'exp-00010', 'description')).click();
      await k.press('Shift+Space'); await k.press('Control+c');
      await page.evaluate(() => window.__grid.focusNewRow());
      await k.press('Control+v');
      await page.waitForTimeout(300);
    }
    const c = await cellR(page, 'exp-00011', 'description');
    await c.click();
    if (variant === 'wait-after-click') await page.waitForTimeout(200);
    await k.press('Shift+Space');
    await k.press('Control+x');
    await page.waitForTimeout(200);
    console.log(variant.padEnd(18), 'clipboard:', JSON.stringify((await page.evaluate(() => navigator.clipboard.readText())).slice(0, 30)), 'bar', (await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent)).slice(-40));
    await browser.close();
  }
})();
