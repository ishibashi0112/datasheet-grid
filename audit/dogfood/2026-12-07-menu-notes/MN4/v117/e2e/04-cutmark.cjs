const { open, cellCenter, waitLoaded, clickMenu } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2 });
  await waitLoaded(page);
  await page.waitForTimeout(800);
  const a = await cellCenter(page, 4, 'name');
  const b = await cellCenter(page, 6, 'kana');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  const c = await cellCenter(page, 5, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '切り取り');
  await page.waitForTimeout(400);
  const clip = { x: 180, y: 240, width: 400, height: 140 };
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/04-cut-menu.png', clip });
  const overlay1 = await page.evaluate(() => [...document.querySelectorAll('[class*="copy"],[class*="cut"]')].map((e) => e.className).slice(0, 10));
  console.log('menu cut overlay classes:', overlay1, 'focus:', await page.evaluate(() => document.activeElement?.className));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // キーで切り取り
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  await page.keyboard.press('Control+x');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/04-cut-key.png', clip });
  const overlay2 = await page.evaluate(() => [...document.querySelectorAll('[class*="copy"],[class*="cut"]')].map((e) => e.className).slice(0, 10));
  console.log('key cut overlay classes:', overlay2);
  console.log(logs.join('\n'));
  await browser.close();
})();
