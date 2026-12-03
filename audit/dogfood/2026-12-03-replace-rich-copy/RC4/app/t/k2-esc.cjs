// Esc の戻り先・▸ の開閉・Ctrl+F / Ctrl+H の切り替え
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag}${a.type ? '[' + a.type + ']' : ''} label=${a.label ?? ''} text=${a.text.slice(0, 12)} findbar=${a.inFindBar}` : 'null';
async function enterGrid(page) {
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.hasAttribute('data-ssg-ime-input'))) return;
  }
  throw new Error('グリッドに入れない');
}
async function focusTo(page, pred, key = 'Tab', max = 12) {
  for (let i = 0; i < max; i++) {
    const a = await activeInfo(page);
    if (pred(a)) return a;
    await page.keyboard.press(key);
  }
  return activeInfo(page);
}
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  const state = () => page.evaluate(() => {
    const b = document.querySelector('.ssg-root .ssg-find-bar');
    return b ? { open: true, replace: b.classList.contains('ssg-find-bar--replace'), toggle: b.querySelector('.ssg-find-bar-toggle')?.getAttribute('aria-expanded'), q: b.querySelector('.ssg-find-bar-input')?.value, r: b.querySelectorAll('.ssg-find-bar-input')[1]?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent } : { open: false };
  });
  const activeCell = () => page.evaluate(() => document.querySelector('.ssg-root')?.querySelector('.ssg-bottom-bar, .ssg-bar--bottom')?.textContent?.slice(0, 40));
  await enterGrid(page);
  await page.keyboard.press('ArrowDown');
  // 1. Ctrl+F → 閉じた形
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(150);
  console.log('Ctrl+F:', await state(), fmt(await activeInfo(page)));
  // 2. 検索欄の中で Ctrl+H → 置換の段が開く
  await page.keyboard.type('サーバ');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('検索欄で Ctrl+H:', await state(), fmt(await activeInfo(page)));
  // 3. 検索欄で Ctrl+F(開いている)→ ?
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(150);
  console.log('検索欄で Ctrl+F:', await state(), fmt(await activeInfo(page)));
  // 4. Shift+Tab → ▸、Enter で開閉
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab:', fmt(await activeInfo(page)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  console.log('▸ Enter:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  console.log('▸ Space:', await state(), fmt(await activeInfo(page)));
  // 5. 置換後の欄で打って Esc
  await focusTo(page, (a) => a?.label === '置換後の文字');
  await page.keyboard.type('サーバー');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('置換後の欄で Esc:', await state(), fmt(await activeInfo(page)));
  // 6. Ctrl+H で開き直す(前の文字が残るか)
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('開き直し Ctrl+H:', await state(), fmt(await activeInfo(page)));
  // 7. 置換ボタンで Esc
  await focusTo(page, (a) => a?.text === '置換' && a?.tag === 'BUTTON');
  console.log('at', fmt(await activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('置換ボタンで Esc:', await state(), fmt(await activeInfo(page)));
  // 8. チェックボックスで Esc
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  await focusTo(page, (a) => a?.type === 'checkbox' && a?.inFindBar);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('チェックボックスで Esc:', await state(), fmt(await activeInfo(page)));
  // 9. ▸ で Esc
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  await page.keyboard.press('Shift+Tab');
  console.log('at', fmt(await activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('▸ で Esc:', await state(), fmt(await activeInfo(page)));
  // 10. 最後の当たりを 置換 ボタンで置換したとき(フォーカス)
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(100);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('窓口へ。');
  await page.waitForTimeout(400);
  console.log('検索 窓口へ。:', await state());
  console.log('--- console');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
