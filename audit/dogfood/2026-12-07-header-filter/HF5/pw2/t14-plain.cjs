const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const browser = await chromium.launch();
  for (const mode of ['focus', 'blur', 'clear']) {
    const page = await browser.newPage();
    await page.goto('http://localhost:5775/plain-focus.html?mode=' + mode);
    const cdp = await page.context().newCDPSession(page);
    await page.click('#inp'); await page.keyboard.press('End');
    await page.keyboard.press('ArrowDown');
    const before = await page.evaluate(() => `${document.activeElement.id} sel=${document.getSelection().type}`);
    for (const t of ['す', 'すず']) await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length });
    await cdp.send('Input.insertText', { text: '鈴木' });
    await page.keyboard.insertText('X');
    const after = await page.evaluate(() => `${document.activeElement.id} input=${inp.value}`);
    console.log(`${mode}: ↓ の後 focus=${before} → IME と insertText の後 focus=${after}`);
    await page.close();
  }
  await browser.close();
})();
