const { open, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const ids = (e) => e.ids.length > 8 ? `${e.ids.length} rows ${e.ids[0]}..${e.ids.at(-1)}` : e.ids.join(',');
  const undo = async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(300); };
  // Ctrl+D: 役職 row 1(部長)から 下 3 行(range)
  let n = await logLen(page);
  await clickCell(page, 41, 'team'); // 第二チーム 40..79 を選ぶ
  await clickCell(page, 41, 'name', ['Shift']);
  pr('sel', (await state(page)).sel.range);
  // Ctrl+Enter 一括入力: 選択の中で打ち始めて Ctrl+Enter
  await page.keyboard.press('Shift+Tab'); // ?
  pr('after shift+tab', await state(page));
  // Ctrl+R: 右へコピー(チーム → 役職?)はやめて、Shift+Space / Ctrl+Space
  await clickCell(page, 10, 'team');
  await page.keyboard.press('Shift+Space'); await page.waitForTimeout(200);
  pr('Shift+Space on team merge', await state(page));
  await clickCell(page, 10, 'team');
  await page.keyboard.press('Control+Space'); await page.waitForTimeout(200);
  pr('Ctrl+Space on team merge', await state(page));
  // Ctrl+D: 氏名 5 → チーム 5..8 範囲(結合を含む)で Ctrl+D
  n = await logLen(page);
  await clickCell(page, 5, 'role'); await clickCell(page, 8, 'role', ['Shift']);
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  pr('Ctrl+D role 5..8', (await logSince(page, n)).map((e) => ({ n: e.n, ids: ids(e), f: e.fields })));
  await undo();
  // Ctrl+D で結合(在籍 5..12)のある列を含む: 入社日 4..7 + 在籍
  n = await logLen(page);
  await clickCell(page, 3, 'active'); await clickCell(page, 7, 'active', ['Shift']);
  pr('sel active 3..7', (await state(page)).sel.range);
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  pr('Ctrl+D active 3..', (await logSince(page, n)).map((e) => ({ n: e.n, ids: ids(e), f: e.fields })));
  await undo();
  // Ctrl+Enter: チーム 第二(40..79)と第三(80..119)を選び「営業X」
  n = await logLen(page);
  await clickCell(page, 45, 'team'); await clickCell(page, 85, 'team', ['Shift']);
  pr('sel team 2-3', (await state(page)).sel.range);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業X'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(400);
  pr('Ctrl+Enter', (await logSince(page, n)).map((e) => ({ n: e.n, ids: ids(e), f: e.fields })));
  await undo();
  // Ctrl+D で 1 行: 結合の左上(チーム 第二の左上 row 40)で Ctrl+D → 上の行(第一チーム)を写す?
  n = await logLen(page);
  await clickCell(page, 45, 'team');
  pr('sel', (await state(page)).sel.range);
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  pr('Ctrl+D on merge (single)', (await logSince(page, n)).map((e) => ({ n: e.n, ids: ids(e), f: e.fields, s: e.sample.slice(0, 1) })));
  await undo();
  // Ctrl+R: 部署 → チーム (部署の結合を選んで チーム まで広げ Ctrl+R)
  n = await logLen(page);
  await clickCell(page, 170, 'dept'); await page.keyboard.press('Shift+ArrowRight');
  pr('sel dept+team', (await state(page)).sel.range);
  await page.keyboard.press('Control+r'); await page.waitForTimeout(300);
  pr('Ctrl+R', (await logSince(page, n)).map((e) => ({ n: e.n, ids: ids(e), f: e.fields, s: e.sample.slice(0, 1) })));
  await undo();
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
