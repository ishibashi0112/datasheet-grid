const { open, shot, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  // マウスを使わずに Tab でグリッドへ
  const order = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const a = await activeInfo(page);
    order.push(a);
    if (a && (a.cls || '').includes('ssg-')) { if (a.tag !== 'INPUT' || (a.cls||'').includes('ime') || a.label) {} }
    if (a && a.tag === 'INPUT' && (await page.evaluate(() => document.activeElement.hasAttribute('data-ssg-ime-input')))) break;
    if (a && (a.cls || '').includes('ssg-shell')) break;
  }
  console.log('Tab order:', JSON.stringify(order, null, 1));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  console.log('after Ctrl+H', await activeInfo(page));
  const html = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.outerHTML);
  console.log(html);
  await shot(page, '02-ctrlh');
  console.log(logs.join('\n'));
  await browser.close();
})();
