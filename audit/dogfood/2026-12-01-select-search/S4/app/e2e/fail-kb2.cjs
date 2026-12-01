const { open, shot, clickCell, cellText } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const act = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.toString().slice(0,30)} role=${a?.getAttribute('role')} val=${a?.value ?? ''}`; });
  const pop = () => page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.textContent?.slice(0, 60) ?? '(なし)');
  const calls = () => page.evaluate(() => window.__partsCalls.map(c => c.query).join('|'));
  const ac = () => page.evaluate(() => JSON.stringify(window.__getGrid().getActiveCell()));
  // A: 失敗 → 文字を打つ → 再取得?
  await page.evaluate(() => { window.__serverSettings.fail = true; });
  await clickCell(page, 'IN-00002', 'partId');
  console.log('before', await cellText(page, 'IN-00002', 'partId'), await ac());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('A failed:', await pop(), 'calls', await calls());
  await page.evaluate(() => { window.__serverSettings.fail = false; });
  await page.keyboard.type('ベ'.normalize(), { delay: 30 }).catch(() => {});
  await page.keyboard.type('x', { delay: 30 });
  await page.waitForTimeout(900);
  console.log('A typed x:', await pop(), 'calls', await calls(), await act());
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(900);
  console.log('A backspace:', await pop(), 'calls', await calls(), await act());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // B: 失敗 → Enter → どこへ? 値は?
  await page.evaluate(() => { window.__serverSettings.fail = true; window.__partsCalls = []; });
  await clickCell(page, 'IN-00008', 'partId');
  console.log('B before', await cellText(page, 'IN-00008', 'partId'), await ac());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('B failed:', await pop(), await act());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('B after Enter:', await pop(), await act(), await ac(), 'cell', await cellText(page, 'IN-00008', 'partId'), 'changes', await page.evaluate(() => window.__rowsChanges.length));
  // C: 読み込み中(60 秒)に Enter
  await page.evaluate(() => { window.__serverSettings.fail = false; window.__serverSettings.delayMs = 60000; });
  await clickCell(page, 'IN-00008', 'partId');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('C loading:', await pop());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('C after Enter while loading:', await pop(), await act(), await ac());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('C after Esc:', await pop(), await act(), await ac(), 'cell', await cellText(page, 'IN-00008', 'partId'));
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
