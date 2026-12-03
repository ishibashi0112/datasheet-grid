// IME オンのまま(CDP の imeSetComposition / insertText)検索の欄と置換後の欄に打つ
const { open, shot, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' + (process.env.DIALOG ? '' : '') });
  const cdp = await page.context().newCDPSession(page);
  const comp = (text) => cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  const commit = (text) => cdp.send('Input.insertText', { text });
  await page.evaluate(() => {
    window.__keys = [];
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Tab') window.__keys.push(`${e.key} composing=${e.isComposing} keyCode=${e.keyCode} target=${e.target.getAttribute('aria-label')}`); }, true);
    document.addEventListener('compositionend', (e) => window.__keys.push(`compositionend "${e.data}"`), true);
  });
  const state = () => page.evaluate(() => {
    const b = document.querySelector('.ssg-root .ssg-find-bar');
    return b ? { q: b.querySelector('.ssg-find-bar-input')?.value, r: b.querySelectorAll('.ssg-find-bar-input')[1]?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent, changes: window.__app.rowsChangeLog.length } : { open: false };
  });
  await page.locator('.ssg-body-cell').nth(3).click();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  // A. 検索の欄
  await comp('といあわせ');
  await page.waitForTimeout(150);
  console.log('A 変換中(といあわせ):', await state());
  await comp('問合せ');
  await page.keyboard.press('Enter'); // 変換中の Enter
  await page.waitForTimeout(150);
  console.log('A 変換中に Enter:', await state());
  await commit('問合せ');
  await page.waitForTimeout(400);
  console.log('A 確定:', await state());
  // 変換中の Escape(取り消し)
  await comp('ああ');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  console.log('A 変換中に Esc:', await state(), (await activeInfo(page)).label);
  await commit('');
  await page.waitForTimeout(300);
  console.log('A 空で確定:', await state(), (await activeInfo(page)).label);
  // B. 置換後の欄
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  console.log('B 欄:', (await activeInfo(page)).label);
  await comp('といあわせ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('B 変換中に Enter:', await state());
  await comp('問い合わせ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('B 変換中に Enter(2):', await state());
  await commit('問い合わせ');
  await page.waitForTimeout(200);
  console.log('B 確定:', await state());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('B 確定後の Enter:', await state());
  // 変換中の Tab
  await comp('あ');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  console.log('B 変換中に Tab:', await state(), (await activeInfo(page)).label ?? (await activeInfo(page)).text);
  await commit('');
  // C. グリッドで imeDirectInput(検索バーを開いたまま)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('C Esc 後のフォーカス:', (await activeInfo(page)).label);
  await page.keyboard.press('ArrowDown');
  await comp('ようご');
  await page.waitForTimeout(150);
  await commit('用語');
  await page.waitForTimeout(200);
  const ed = await page.evaluate(() => ({ editor: document.activeElement?.getAttribute('aria-label'), value: document.activeElement?.value }));
  console.log('C 直接入力:', ed);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const last = await page.evaluate(() => window.__app.rowsChangeLog.at(-1)?.diffs);
  console.log('C 書いた:', JSON.stringify(last));
  console.log('keys:', (await page.evaluate(() => window.__keys)).join('\n  '));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
