// <dialog>(showModal)の中で Ctrl+H と置換とコピー(キーボードだけ)
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag}${a.type ? '[' + a.type + ']' : ''} label=${a.label ?? ''} text=${(a.text || '').slice(0, 14)} findbar=${a.inFindBar} dialog=${a.inDialog}` : 'null';
async function focusTo(page, pred, key = 'Tab', max = 16) {
  for (let i = 0; i < max; i++) {
    const a = await activeInfo(page);
    if (pred(a)) return a;
    await page.keyboard.press(key);
  }
  return activeInfo(page);
}
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  const dlgOpen = () => page.evaluate(() => document.querySelector('dialog').open);
  const state = () => page.evaluate(() => {
    const b = document.querySelector('dialog .ssg-find-bar');
    return { dialog: document.querySelector('dialog').open, bar: b ? { q: b.querySelector('.ssg-find-bar-input')?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent } : null, mainBar: !!document.querySelector('main .ssg-find-bar') };
  });
  await focusTo(page, (a) => a?.text === 'ダイアログで開く');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('開いた直後のフォーカス:', fmt(await activeInfo(page)));
  await focusTo(page, (a) => a?.label === 'セルへの入力' && a.inDialog);
  console.log('グリッドへ:', fmt(await activeInfo(page)));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('Ctrl+H:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.type('サーバ');
  await page.waitForTimeout(400);
  await shot(page, '08-dialog-replace');
  await focusTo(page, (a) => a?.label === '置換後の文字');
  await page.keyboard.type('サーバー');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('置換:', await state());
  // 置換後の欄で Esc → 検索バーだけ閉じる?
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('置換後の欄で Esc:', await state(), fmt(await activeInfo(page)));
  // 開き直してすべて置換 → フォーカスが消えた後の Esc
  await page.keyboard.press('Control+h');
  await page.keyboard.type('サーバ');
  await page.waitForTimeout(400);
  await focusTo(page, (a) => a?.text === 'すべて置換');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  console.log('すべて置換:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('その後の Esc:', await state(), fmt(await activeInfo(page)));
  const changes = await page.evaluate(() => ({ dlg: window.__app.dialog().getChanges().rowCount, main: window.__app.main().getChanges().rowCount, log: window.__app.rowsChangeLog.map((e) => e.source + ':' + e.diffs.length) }));
  console.log('変更:', changes);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
