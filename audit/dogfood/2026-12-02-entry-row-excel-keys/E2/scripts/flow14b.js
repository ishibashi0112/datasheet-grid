const { open, reset, state, cellR } = require('./lib');
(async () => {
  await reset('never');
  for (const sel of ['shift-space', 'range-desc-memo', 'range-with-no-col', 'single']) {
    const { browser, page, logs } = await open({});
    const k = page.keyboard;
    await page.evaluate(() => navigator.clipboard.writeText('SENTINEL'));
    await (await cellR(page, 'exp-00011', 'description')).click();
    if (sel === 'shift-space') await k.press('Shift+Space');
    if (sel === 'range-desc-memo') { for (let i = 0; i < 4; i++) await k.press('Shift+ArrowRight'); }
    if (sel === 'range-with-no-col') { for (let i = 0; i < 5; i++) await k.press('Shift+ArrowRight'); }
    await k.press('Control+x');
    await page.waitForTimeout(200);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    const bar = await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent);
    console.log(sel.padEnd(18), 'clipboard after Ctrl+X:', JSON.stringify(clip).slice(0, 90), '| bar', bar.slice(-50));
    await page.keyboard.press('Control+c');
    await page.waitForTimeout(100);
    console.log('   Ctrl+C then:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())).slice(0, 90));
    console.log('   ', logs.filter((l) => l.type === 'error' || l.type === 'warning').map((l) => l.text.slice(0, 200)));
    await browser.close();
  }
})();
