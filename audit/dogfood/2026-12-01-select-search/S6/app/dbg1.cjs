const { open, cellLocator, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] ?? 'http://localhost:5616/');
  await (await cellLocator(page, 'r3', 'partCode')).click();
  for (const ch of 'ﾎﾞﾙﾄ m1') {
    if (/[\x20-\x7e]/.test(ch)) await page.keyboard.type(ch); else await page.keyboard.insertText(ch);
    await page.waitForTimeout(100);
    const s = await editorState(page);
    console.log(JSON.stringify(ch), JSON.stringify(s.value), s.setsize, s.highlighted);
  }
  await browser.close();
})();
