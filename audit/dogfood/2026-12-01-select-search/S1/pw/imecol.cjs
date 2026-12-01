// 列ごとに IME で続けて入れる(Enter で下へ)
const { open, clickCell, sleep, listState, rows, changeCount } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const words = [['こうべ', '神戸'], ['おおさか', '大阪'], ['なごや', '名古屋'], ['とうきょう', '東京'], ['さっぽろ', '札幌'], ['ふくおか', '福岡'], ['しょうじ', '商事'], ['あきた', '秋田'], ['みと', '水戸'], ['なは', '那覇']];
  await clickCell(page, 0, 'customer');
  const t0 = Date.now();
  for (const [k, w] of words) {
    for (let i = 1; i <= k.length; i++) await cdp.send('Input.imeSetComposition', { text: k.slice(0, i), selectionStart: i, selectionEnd: i });
    await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length });
    await cdp.send('Input.insertText', { text: w });
    await page.keyboard.press('Enter');
  }
  console.log('ms', Date.now() - t0);
  await sleep(300);
  const r = await rows(page);
  console.log(JSON.stringify(r.slice(0, 10).map((x) => x.customer)), 'changes', await changeCount(page));
  // 担当(allowFreeText)を IME で続けて: 「さとう」→「佐藤」→ ↓ → Enter
  await clickCell(page, 0, 'staff');
  for (const [k, w] of [['さとう', '佐藤'], ['すずき', '鈴木'], ['たなか', '田中']]) {
    for (let i = 1; i <= k.length; i++) await cdp.send('Input.imeSetComposition', { text: k.slice(0, i), selectionStart: i, selectionEnd: i });
    await cdp.send('Input.insertText', { text: w });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }
  await sleep(200);
  console.log('staff', JSON.stringify((await rows(page)).slice(0, 3).map((x) => x.staff)));
  // 品番を IME オン(全角英数)のまま打って Enter で続ける
  await clickCell(page, 0, 'productCode');
  for (const w of ['ｂｒｇ－ｓ－６２０４', 'ｎｕｔ－ｓ－ｍ６', 'ＯＲＧ－Ｓ－Ｐ２２']) {
    await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length });
    await cdp.send('Input.insertText', { text: w });
    await sleep(50);
    await page.keyboard.press('Enter');
  }
  await sleep(200);
  console.log('product', JSON.stringify((await rows(page)).slice(0, 3).map((x) => [x.productCode, x.productName])));
  console.log(logs.join('\n'));
  await browser.close();
})();
