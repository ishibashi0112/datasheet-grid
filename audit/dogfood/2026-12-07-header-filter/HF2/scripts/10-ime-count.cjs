const { open, counts, filters, field } = require('./lib.cjs');
const visible = (page) => page.evaluate(() => {
  const cells = [...document.querySelectorAll('.ssg-body-cell[data-col-key="customer"], .ssg-body-cell')].map((c) => c.textContent);
  return document.querySelector('[aria-rowcount]')?.getAttribute('aria-rowcount') + ' ' + [...document.querySelectorAll('.ssg-body-row')].slice(0, 30).map((r) => r.textContent).filter((t) => t).slice(0, 3).join(' / ').slice(0, 200);
});
(async () => {
  const { browser, page } = await open('/orders');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(300);
  const inp = field(page, 'customer').locator('input');
  await inp.click();
  const cdp = await page.context().newCDPSession(page);
  for (const s of ['や', 'やま', 'やまだ', '山田']) {
    await cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length });
    await page.waitForTimeout(150);
  }
  await cdp.send('Input.insertText', { text: '山田' });
  for (const t of [100, 300, 600, 1500, 3000]) {
    await page.waitForTimeout(t === 100 ? 100 : t - [100, 300, 600, 1500, 3000][[100, 300, 600, 1500, 3000].indexOf(t) - 1]);
    console.log(`+${t}ms`, JSON.stringify((await filters(page)).columnFilters), JSON.stringify(await counts(page)), await visible(page));
  }
  await page.screenshot({ path: 'shots/10-ime.png' });
  // control: type ASCII 'yamada' and wait
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace');
  await page.waitForTimeout(600);
  await page.keyboard.type('yamada');
  await page.waitForTimeout(600);
  console.log('ascii yamada +600', JSON.stringify((await filters(page)).columnFilters), JSON.stringify(await counts(page)), await visible(page));
  await browser.close();
})();
