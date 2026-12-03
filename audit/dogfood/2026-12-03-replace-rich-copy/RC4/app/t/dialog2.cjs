// ダイアログ: 最後の当たりを置換してフォーカスが消えた後の Esc / コピー
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag} label=${a.label ?? ''} text=${(a.text || '').slice(0, 14)} findbar=${a.inFindBar} dialog=${a.inDialog}` : 'null';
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
  const state = () => page.evaluate(() => {
    const b = document.querySelector('dialog .ssg-find-bar');
    return { dialog: document.querySelector('dialog').open, bar: b ? { q: b.querySelector('.ssg-find-bar-input')?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent } : null };
  });
  await focusTo(page, (a) => a?.text === 'ダイアログで開く');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await focusTo(page, (a) => a?.label === 'セルへの入力' && a.inDialog);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+h');
  await page.keyboard.type('楽々ワークス');
  await page.waitForTimeout(400);
  await focusTo(page, (a) => a?.label === '置換後の文字');
  await page.keyboard.type('社内ポータル');
  await focusTo(page, (a) => a?.text === 'すべて置換');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  console.log('すべて置換:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('その後の Esc:', await state(), fmt(await activeInfo(page)));
  const ch = await page.evaluate(() => ({ dlgChanges: window.__app.dialog().getChanges().rowCount, dlgUnsavedBtn: [...document.querySelectorAll('dialog button')].map((b) => b.textContent).join('|') }));
  console.log(ch);
  // 開き直してコピー
  await page.evaluate(() => document.querySelector('dialog').open || null);
  if (!(await page.evaluate(() => document.querySelector('dialog').open))) {
    await focusTo(page, (a) => a?.text === 'ダイアログで開く', 'Shift+Tab');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    console.log('開き直した:', await state(), fmt(await activeInfo(page)), 'changes', await page.evaluate(() => window.__app.dialog().getChanges().rowCount));
  }
  await focusTo(page, (a) => a?.label === 'セルへの入力' && a.inDialog);
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowDown');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(400);
  const clip = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const out = {};
    for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text();
    return out;
  });
  console.log('types:', Object.keys(clip));
  console.log('text/plain:\n' + clip['text/plain']);
  console.log('text/html:\n' + clip['text/html']);
  require('fs').writeFileSync(__dirname + '/../../dialog-copy.html', clip['text/html'] || '');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
