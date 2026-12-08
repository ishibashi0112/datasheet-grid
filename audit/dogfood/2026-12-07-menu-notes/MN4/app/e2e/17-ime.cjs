const { open, cellCenter, waitLoaded } = require('./lib.cjs');
const dlg = (page) => page.evaluate(() => document.querySelector('[role="dialog"] textarea')?.value ?? null);
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    window.__keys = [];
    document.addEventListener('keydown', (e) => window.__keys.push(`${e.key}:${e.isComposing}:${e.keyCode}`), true);
  });
  const c = await cellCenter(page, 11, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F2');
  await page.waitForSelector('[role="dialog"] textarea');
  // 変換中 → 確定
  await cdp.send('Input.imeSetComposition', { text: 'こきゃく', selectionStart: 4, selectionEnd: 4 });
  await page.waitForTimeout(100);
  console.log('変換中:', JSON.stringify(await dlg(page)));
  // 変換中に Enter(確定のための Enter)
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229, nativeVirtualKeyCode: 229 });
  await cdp.send('Input.insertText', { text: '顧客' });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await page.waitForTimeout(100);
  console.log('確定(Enter 229):', JSON.stringify(await dlg(page)), 'dialog open', !!(await dlg(page) !== null));
  // 変換中に Esc(変換の取り消し)
  await cdp.send('Input.imeSetComposition', { text: 'めも', selectionStart: 2, selectionEnd: 2 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 229, nativeVirtualKeyCode: 229 });
  await cdp.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await page.waitForTimeout(150);
  console.log('変換中の Esc の後: dialog', JSON.stringify(await dlg(page)));
  // 変換中に Ctrl+Enter
  await cdp.send('Input.imeSetComposition', { text: 'ほぞん', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', modifiers: 2, windowsVirtualKeyCode: 229, nativeVirtualKeyCode: 229 });
  await page.waitForTimeout(150);
  console.log('変換中の Ctrl+Enter(229) の後: dialog', JSON.stringify(await dlg(page)));
  await cdp.send('Input.insertText', { text: '保存' });
  await page.waitForTimeout(100);
  console.log('確定:', JSON.stringify(await dlg(page)));
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('Ctrl+Enter の後 dialog', JSON.stringify(await dlg(page)), ' note:', await page.evaluate(() => window.__app.getNotes().find((n) => n.rowKey === 11 && n.columnKey === 'name')?.text));
  console.log('keys:', await page.evaluate(() => window.__keys.join(' ')));
  console.log(logs.join('\n'));
  await browser.close();
})();
