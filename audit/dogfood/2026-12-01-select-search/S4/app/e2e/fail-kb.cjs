const { open, shot, clickCell, cellText } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const act = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.toString().slice(0,30)} role=${a?.getAttribute('role')} val=${a?.value ?? ''}`; });
  const pop = () => page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.textContent ?? '(なし)');
  const calls = () => page.evaluate(() => window.__partsCalls.length);
  await page.evaluate(() => { window.__serverSettings.fail = true; });
  await clickCell(page, 'IN-00002', 'partId');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('failed:', await pop(), 'calls', await calls(), await act());
  await page.evaluate(() => { window.__serverSettings.fail = false; });
  for (const key of ['ArrowDown', 'Enter', 'Tab', 'F5']) {
    if (key === 'F5') break;
    await page.keyboard.press(key);
    await page.waitForTimeout(900);
    console.log(`after ${key}:`, await pop(), 'calls', await calls(), await act());
  }
  // 打って再取得されるか
  await page.keyboard.type('a', { delay: 30 });
  await page.waitForTimeout(1000);
  console.log('after typing a:', (await pop()).slice(0, 80), 'calls', await calls(), await act());
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(1000);
  console.log('after Backspace:', (await pop()).slice(0, 80), 'calls', await calls(), await act());
  // 一致なしで Tab
  await page.keyboard.press('Escape');
  await clickCell(page, 'IN-00003', 'equipmentId');
  await page.keyboard.type('qqq');
  await page.waitForTimeout(300);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('no match + Tab:', await pop(), await act(), await page.evaluate(() => window.__getGrid().getActiveCell()));
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(200);
  console.log('no match + Shift+Tab:', await pop(), await act());
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
