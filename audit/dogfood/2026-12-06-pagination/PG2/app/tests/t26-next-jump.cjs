const { open, BASE, shot } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto(BASE + '/');
  await page.waitForTimeout(1500);
  const b = await page.getByRole('button', { name: 'Next page' }).boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  console.log('next button at', Math.round(x), Math.round(y));
  for (let i = 0; i < 4; i++) {
    await page.mouse.click(x, y);
    await page.waitForTimeout(250);
    const nb = await page.getByRole('button', { name: 'Next page' }).boundingBox();
    console.log(`click ${i + 1}: page ${await page.evaluate(() => window.__grid.getPageInfo().page + 1)}, next button now at ${Math.round(nb.x + nb.width / 2)},${Math.round(nb.y + nb.height / 2)}`);
  }
  await shot(page, 'next-jump.png', { clip: { x: 80, y: 580, width: 1120, height: 110 } });
  await browser.close();
})();
