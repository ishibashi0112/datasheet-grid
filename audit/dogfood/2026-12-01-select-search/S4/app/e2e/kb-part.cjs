const { open, shot, clickCell, cellText } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const act = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.toString().slice(0,30)} role=${a?.getAttribute('role')} label=${a?.getAttribute('aria-label')} val=${a?.value ?? ''}`; });
  const opts = () => page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : '')).slice(0, 6));
  const grid = () => page.evaluate(() => window.__getGrid()?.getActiveCell());
  // insertText のみ(Playwright の type('ベ'))を text 列と 部品列で比べる
  await clickCell(page, 'IN-00002', 'note');
  await page.keyboard.type('ベ');
  await page.waitForTimeout(200);
  console.log('note insertText →', await act());
  await page.keyboard.press('Escape');
  await clickCell(page, 'IN-00002', 'partId');
  await page.keyboard.type('ベ');
  await page.waitForTimeout(200);
  console.log('part insertText →', await act());
  await page.keyboard.press('Escape');
  // CDP IME で「ベアリング」
  await clickCell(page, 'IN-00002', 'partId');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'べあ', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(80);
  await cdp.send('Input.insertText', { text: 'ベア' });
  await page.waitForTimeout(150);
  console.log('part IME →', await act(), JSON.stringify(await page.evaluate(() => window.__partsCalls.map(c => c.query))));
  await page.waitForTimeout(900);
  console.log('opts', await opts());
  await shot(page, '07-part-ime');
  // 打ち足す(IME)
  await cdp.send('Input.imeSetComposition', { text: 'りんぐ', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(80);
  console.log('composing in editor → opts', await opts(), await act());
  await cdp.send('Input.insertText', { text: 'リング' });
  await page.waitForTimeout(100);
  console.log('after commit (before debounce) opts', await opts(), await page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.className));
  await page.waitForTimeout(1000);
  console.log('after load', await opts(), JSON.stringify(await page.evaluate(() => window.__partsCalls.map(c => [c.query, c.aborted, c.resolved]))));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('part cell', await cellText(page, 'IN-00002', 'partId'), await grid(), await act());
  // 最後の列(備考)で Tab
  await clickCell(page, 'IN-00002', 'note');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('Tab at last col →', await act(), await grid());
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
