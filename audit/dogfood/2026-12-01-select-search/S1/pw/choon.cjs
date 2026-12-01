// IME のひらがなモードで「-」を打つと「ー」(長音)になる: 品番 BRG-S-6204 / 得意先 C-0005
const { open, clickCell, sleep, listState, rows } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const tries = [
    ['productCode', 'ｂｒｇーｓー６２０４'],
    ['productCode', 'brgーsー6204'],
    ['productCode', 'ｂｒｇ‐ｓ‐６２０４'], // U+2010
    ['productCode', 'ｂｒｇ−ｓ−６２０４'], // U+2212
    ['customer', 'ｃー０００５'],
    ['productCode', 'ｂｒｇ'],
  ];
  let row = 0;
  for (const [col, w] of tries) {
    await clickCell(page, row, col);
    await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length });
    await cdp.send('Input.insertText', { text: w });
    await sleep(200);
    const s = await listState(page);
    console.log(col, JSON.stringify(w), '→ setsize', s.setsize ?? 0, 'first', s.activeText, 'status', JSON.stringify(s.status));
    await page.keyboard.press('Escape');
    row++;
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
