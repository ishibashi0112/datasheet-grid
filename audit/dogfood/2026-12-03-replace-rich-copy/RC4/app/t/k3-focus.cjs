// 最後の当たりを置換ボタンで置換したときのフォーカス / 置換ボタンで Esc
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag}${a.type ? '[' + a.type + ']' : ''} label=${a.label ?? ''} text=${a.text.slice(0, 12)} findbar=${a.inFindBar}` : 'null';
async function enterGrid(page) {
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.hasAttribute('data-ssg-ime-input'))) return;
  }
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
    return b ? { q: b.querySelector('.ssg-find-bar-input')?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent } : { open: false };
  });
  await enterGrid(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+h');
  await page.keyboard.type('経費申請に関する');
  await page.waitForTimeout(400);
  await focusTo(page, (a) => a?.label === '置換後の文字');
  await page.keyboard.type('経費申請についての');
  await page.keyboard.press('Tab'); // 置換 ボタン
  console.log('at', fmt(await activeInfo(page)), await state());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('置換ボタンで Esc:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Control+h');
  await page.keyboard.type('経費申請に関する');
  await page.waitForTimeout(400);
  await focusTo(page, (a) => a?.text === '置換' && a?.inFindBar);
  console.log('at', fmt(await activeInfo(page)), await state());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('最後の当たりを 置換 ボタンで:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('その後の Esc:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  console.log('Ctrl+Z:', await page.evaluate(() => window.__app.rows()[0].description));
  await browser.close();
})();
