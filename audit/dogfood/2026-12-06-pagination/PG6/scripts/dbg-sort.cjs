const P = require('./pglib.cjs');
(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=300&bar=default' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__h.orders.setPage(5));
  await page.waitForTimeout(300);
  await P.takeLog(page);
  for (const name of [/^数量/, /^顧客/]) {
    const hdr = page.getByRole('columnheader', { name }).first();
    const hb = await hdr.boundingBox();
    console.log(name, hb, await hdr.getAttribute('aria-sort'));
    await page.keyboard.down('Shift');
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
    await page.keyboard.up('Shift');
    await page.waitForTimeout(400);
    console.log(await P.pageInfo(page), (await P.takeLog(page)).filter((l) => l.name !== 'canEditCell').map((l) => l.name + JSON.stringify(l.data).slice(0, 80)));
    console.log(await page.evaluate(() => window.__h.orders.getState().sort));
  }
  await browser.close();
})();
