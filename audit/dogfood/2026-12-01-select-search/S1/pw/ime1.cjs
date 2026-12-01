// IME の模擬: imeDirectInput での打ち始め、変換中の一覧、編集中の変換
const { open, shot, clickCell, dblCell, sleep, listState, rows, changeCount } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const cdp = await page.context().newCDPSession(page);
  const compose = async (t) => cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length });
  const commit = async (t) => cdp.send('Input.insertText', { text: t });

  // a) セルを選んだまま IME で打ち始め(変換中)
  await clickCell(page, 0, 'customer');
  await compose('お'); await sleep(50); await compose('おお'); await sleep(50); await compose('おおさ'); await sleep(50); await compose('おおさか');
  await sleep(300);
  console.log('a) composing', JSON.stringify(await listState(page)));
  console.log('   activeEl', await page.evaluate(() => { const a = document.activeElement; return a.tagName + ' ' + [...a.attributes].map((x) => x.name + '=' + x.value).join(' '); }));
  await shot(page, '05-ime-composing');
  await compose('大阪');
  await sleep(100);
  await commit('大阪');
  await sleep(300);
  console.log('a) committed', JSON.stringify(await listState(page)));
  await shot(page, '06-ime-committed');
  await page.keyboard.press('Enter');
  await sleep(200);
  let r = await rows(page);
  console.log('a) row0 customer', r[0].customer, 'changes', await changeCount(page));

  // b) ひらがなのまま確定(読みがなで当てる)
  await compose('しょう'); await sleep(50); await compose('しょうじ');
  await sleep(100);
  await commit('しょうじ');
  await sleep(300);
  console.log('b) hiragana', JSON.stringify(await listState(page)));
  await page.keyboard.press('Escape');
  await sleep(200);

  // c) F2 で開いてから IME で打つ(編集中の変換)
  await clickCell(page, 2, 'customer');
  await page.keyboard.press('F2');
  await sleep(200);
  console.log('c) F2 empty', JSON.stringify(await listState(page)));
  await compose('な'); await sleep(50); await compose('なご'); await sleep(50); await compose('なごや');
  await sleep(300);
  console.log('c) composing', JSON.stringify(await listState(page)));
  await page.keyboard.press('ArrowDown').catch(() => {});
  await commit('名古屋');
  await sleep(300);
  console.log('c) committed', JSON.stringify(await listState(page)));
  await page.keyboard.press('Tab');
  await sleep(200);
  r = await rows(page);
  console.log('c) row2 customer', r[2].customer);

  // d) 品番の列: IME オンのまま英数(全角)で打ち始め「ｂｌｔ」→ 確定
  await clickCell(page, 3, 'productCode');
  await compose('ｂ'); await compose('ｂｌ'); await compose('ｂｌｔ');
  await commit('ｂｌｔ');
  await sleep(300);
  console.log('d) zenkaku', JSON.stringify(await listState(page)));
  await page.keyboard.press('Enter');
  await sleep(200);
  r = await rows(page);
  console.log('d) row3', JSON.stringify(r[3]));
  console.log(logs.join('\n'));
  await browser.close();
})();
