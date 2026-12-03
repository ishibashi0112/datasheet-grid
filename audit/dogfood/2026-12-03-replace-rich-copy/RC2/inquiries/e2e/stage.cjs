const { open, shot, cellLocator } = require('./lib.cjs');
(async () => {
  const which = process.argv[2] || 'stage1';
  const { browser, page, logs } = await open('/' + which);
  console.log('--- logs after load');
  console.log(logs.join('\n'));
  logs.length = 0;
  // click a cell, Ctrl+H
  const c = await cellLocator(page, 'INQ-00003', 'customer');
  await c.click();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(400);
  const bar1 = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar, [class*="find-bar"]');
    return bar ? bar.outerHTML.slice(0, 1500) : null;
  });
  console.log('--- after Ctrl+H, find bar:', bar1);
  await shot(page, `${which}-ctrlh.png`, { clip: { x: 0, y: 0, width: 1400, height: 300 } });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // toolbar button Find & replace
  await page.click('[data-testid="btn-replace"]');
  await page.waitForTimeout(400);
  const bar2 = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar, [class*="find-bar"]');
    return bar ? bar.outerHTML.slice(0, 1500) : null;
  });
  console.log('--- after openFind({replace:true}), find bar:', bar2);
  await page.keyboard.press('Escape');
  // copy 2x2
  await (await cellLocator(page, 'INQ-00002', 'subject')).click();
  await (await cellLocator(page, 'INQ-00003', 'status')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(400);
  const clip = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const out = {};
    for (const item of items) for (const t of item.types) out[t] = await (await item.getType(t)).text();
    return out;
  });
  console.log('--- clipboard types', Object.keys(clip), JSON.stringify(clip).slice(0, 600));
  console.log('--- logs after interactions');
  console.log(logs.join('\n'));
  await browser.close();
})();
