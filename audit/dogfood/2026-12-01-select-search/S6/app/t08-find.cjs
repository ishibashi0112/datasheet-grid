const { open, shot, cellLocator } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  await (await cellLocator(page, 'r1', 'note')).click();
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(300);
  const out = [];
  for (const q of ['M8×20', 'P-000403', 'S-0001', '山田製作所', '購入品', 'purchase', 'ろっかく', 'SUS304', 'ベルトコンベヤ']) {
    const input = page.locator('.ssg-find-bar input').first();
    await input.fill('');
    await page.keyboard.type(q, { delay: 0 });
    await page.waitForTimeout(700);
    const txt = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent);
    const marks = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-mark')].slice(0, 3).map(m => m.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key') + ':' + m.textContent));
    out.push({ q, bar: txt, marks });
  }
  for (const o of out) console.log(JSON.stringify(o));
  await page.locator('.ssg-find-bar input').first().fill('');
  await page.keyboard.type('山田', { delay: 0 });
  await page.waitForTimeout(700);
  console.log(await shot(page, '08-find'));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
