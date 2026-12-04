// 検索バーを開いたままグリッドへ戻り、範囲を選んで、また検索バーへ(キーボードだけ)
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag} label=${a.label ?? ''} text=${(a.text || '').slice(0, 14)} findbar=${a.inFindBar}` : 'null';
async function focusTo(page, pred, key = 'Tab', max = 14) {
  for (let i = 0; i < max; i++) { const a = await activeInfo(page); if (pred(a)) return a; await page.keyboard.press(key); }
  return activeInfo(page);
}
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  const state = () => page.evaluate(() => {
    const b = document.querySelector('main .ssg-find-bar');
    const inp = b?.querySelector('.ssg-find-bar-input');
    return b ? { q: inp?.value, sel: inp ? `${inp.selectionStart}-${inp.selectionEnd}` : '', count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent, scope: b.querySelector('input[type=checkbox]')?.checked, range: document.querySelector('main .ssg-bottom-bar, main [class*=bottom-bar]')?.textContent?.match(/範囲\s*\S+/)?.[0] } : { open: false };
  });
  await focusTo(page, (a) => a?.label === 'セルへの入力');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+h');
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(400);
  console.log('打った:', await state());
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab:', fmt(await activeInfo(page)));
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab:', fmt(await activeInfo(page)), await state());
  // グリッドで範囲を選ぶ
  await page.keyboard.press('Control+Home');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 13; i++) await page.keyboard.press('Shift+ArrowDown');
  console.log('範囲を選んだ:', await state());
  // 検索バーへ戻る: Ctrl+H
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  console.log('Ctrl+H で戻る:', fmt(await activeInfo(page)), await state());
  await focusTo(page, (a) => a?.type === 'checkbox' && a.inFindBar);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  console.log('チェック:', await state());
  await browser.close();
})();
