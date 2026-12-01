const { open, shot, clickCell, cellText } = require('./lib.cjs');
async function imeType(page, cdp, kana, text) {
  await cdp.send('Input.imeSetComposition', { text: kana, selectionStart: kana.length, selectionEnd: kana.length });
  await page.waitForTimeout(50);
  await cdp.send('Input.insertText', { text });
}
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const act = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.toString().slice(0,24)} val=${a?.value ?? ''}`; });
  const pop = () => page.evaluate(() => document.querySelector('.ssg-select-editor-popover')?.textContent?.slice(0, 50) ?? '(なし)');
  const ac = () => page.evaluate(() => JSON.stringify(window.__getGrid().getActiveCell()));
  const st = async (l) => console.log(l, '|', await pop(), '|', await act(), '|', await ac());
  await page.evaluate(() => Object.assign(window.__serverSettings, { delayMs: 2500, fail: true }));
  await clickCell(page, 'IN-00012', 'partId');
  await imeType(page, cdp, 'べ', 'ベ');
  await page.waitForTimeout(60);
  await page.keyboard.press('Enter');
  await st('Enter pending');
  await page.waitForTimeout(3000);
  await st('after fail');
  await shot(page, '08b-pending-failed');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await st('after Esc');
  await clickCell(page, 'IN-00013', 'partId');
  await page.waitForTimeout(200);
  await st('after click IN-00013');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  await st('after ArrowDown');
  await imeType(page, cdp, 'べ', 'ベ');
  await page.waitForTimeout(300);
  await st('after IME');
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
