// コピーした HTML を contenteditable に本物の Ctrl+V で貼って見る
const h = require('./h.cjs');
(async () => {
  const { browser, context, page, logs } = await h.open({ dsf: 1 });
  const tag = process.env.TAG || 'light';
  if (process.env.DARK) { await page.getByText('ダーク', { exact: true }).click(); await page.waitForTimeout(500); }
  const [r1, c1, r2, c2] = (process.env.RANGE || 'SO-26-00001,id,SO-26-00005,note').split(',');
  await h.clickCell(page, r1, c1);
  await h.clickCell(page, r2, c2, { modifiers: ['Shift'] });
  await page.keyboard.press(process.env.CUT ? 'Control+x' : 'Control+c');
  await page.waitForTimeout(500);
  const p2 = await context.newPage();
  await p2.goto(h.URL + 'paste.html');
  await p2.locator('#box').click();
  await p2.keyboard.press('Control+v');
  await p2.waitForTimeout(400);
  await p2.screenshot({ path: h.SHOTS + `e-paste-${tag}.png`, fullPage: true });
  console.log(await p2.evaluate(() => document.querySelector('#box').innerHTML.slice(0, 400)));
  console.log('logs', logs);
  await browser.close();
})();
