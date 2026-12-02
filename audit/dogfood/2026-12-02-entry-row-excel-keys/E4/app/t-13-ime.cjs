const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const cdp = await page.context().newCDPSession(page);
  const compose = async (steps, commit) => {
    for (const s of steps) { await cdp.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length }); await page.waitForTimeout(30); }
    await cdp.send('Input.insertText', { text: commit });
    await page.waitForTimeout(80);
  };
  const st = async (l) => {
    const s = await page.evaluate(() => ({
      nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'),
      ed: document.querySelector('[role=group][aria-label$="を編集"]')?.getAttribute('aria-label') ?? null,
      edv: document.querySelector('.ssg-cell-editor-input')?.value ?? null,
    }));
    console.log(l.padEnd(26), 'act', JSON.stringify(await active(page)), 'rows', await rowsLen(page), JSON.stringify(s), 'focus', (await focusInfo(page)).slice(0, 40));
  };
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('End');
  await st('on new row note');
  // 変換中
  await cdp.send('Input.imeSetComposition', { text: 'きゃく', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(80);
  await st('composing');
  await page.screenshot({ path: SHOTS + '13a-ime-composing.png' });
  await cdp.send('Input.imeSetComposition', { text: '客先', selectionStart: 2, selectionEnd: 2 });
  await cdp.send('Input.insertText', { text: '客先' });
  await page.waitForTimeout(100);
  await st('committed 客先');
  await page.screenshot({ path: SHOTS + '13b-ime-committed.png' });
  await k.type('houmon');
  await k.press('Enter');
  await page.waitForTimeout(100);
  await st('Enter');
  console.log('last row', JSON.stringify(await page.evaluate(() => window.__e4.rows().slice(-1)[0])));
  // 入力行の出勤で全角
  await k.press('Home'); await k.press('ArrowRight'); await k.press('ArrowRight');
  await st('new row clockIn');
  await compose(['０', '０９', '０９：', '０９：３０'], '０９：３０');
  await st('ime clockIn');
  await k.press('Tab');
  await st('Tab');
  // 社員(select)で IME → 捨てる
  await k.press('Home'); await k.press('ArrowRight');
  await compose(['さとう'], '佐藤');
  await st('ime on select col');
  // 日付で IME → 捨てる
  await k.press('Home');
  await compose(['２０２６'], '２０２６');
  await st('ime on date col');
  await k.press('Escape');
  await st('Escape');
  await page.waitForTimeout(100);
  await st('after Escape');
  const c = await changes(page);
  console.log('added', JSON.stringify(c.added.map((a) => a.row)));
  // 空の入力行で IME の変換を Escape で取り消す
  await k.press('End');
  await cdp.send('Input.imeSetComposition', { text: 'てすと', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
  await page.waitForTimeout(80);
  await st('ime cancelled');
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
