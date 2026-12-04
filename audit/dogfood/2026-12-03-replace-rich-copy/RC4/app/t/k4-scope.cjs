// 「選んだ範囲だけ」をキーボードで
const { open, shot, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag}${a.type ? '[' + a.type + ']' : ''} label=${a.label ?? ''} text=${a.text.slice(0, 12)} findbar=${a.inFindBar}` : 'null';
async function enterGrid(page) {
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.hasAttribute('data-ssg-ime-input'))) return;
  }
}
async function focusTo(page, pred, key = 'Tab', max = 14) {
  for (let i = 0; i < max; i++) {
    const a = await activeInfo(page);
    if (pred(a)) return a;
    await page.keyboard.press(key);
  }
  return activeInfo(page);
}
(async () => {
  const forced = process.env.FORCED === '1';
  const { browser, page, logs } = await open({ query: '/?fail=0' + (process.env.THEME ? '&theme=' + process.env.THEME : ''), forcedColors: forced ? 'active' : undefined, dsf: 2 });
  const state = () => page.evaluate(() => {
    const b = document.querySelector('.ssg-root .ssg-find-bar');
    return b ? { q: b.querySelector('.ssg-find-bar-input')?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent, scope: b.querySelector('input[type=checkbox]')?.checked, overlay: document.querySelectorAll('.ssg-root .ssg-find-scope-overlay').length } : { open: false };
  });
  await enterGrid(page);
  await page.keyboard.press('ArrowDown');
  // 1 セルだけでチェック
  await page.keyboard.press('Control+h');
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(300);
  await focusTo(page, (a) => a?.type === 'checkbox' && a?.inFindBar);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  console.log('1 セルでチェック:', await state(), fmt(await activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // 説明の列(5 列目)の 1〜14 行を選ぶ: → 4 回(ID→用語→読み→分類→説明)
  await page.keyboard.press('Control+Home');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 13; i++) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight'); // 英語も
  const sel = await page.evaluate(() => document.querySelector('.ssg-root .ssg-bottom-bar, .ssg-root [class*=bottom]')?.textContent);
  console.log('選択:', sel);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('開いた(前の文字):', await state());
  await page.keyboard.press('Control+a');
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(300);
  console.log('全体:', await state());
  await focusTo(page, (a) => a?.type === 'checkbox' && a?.inFindBar);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  console.log('範囲だけ:', await state(), fmt(await activeInfo(page)));
  await shot(page, forced ? '05-scope-forced' : (process.env.THEME === 'dark' ? '05-scope-dark' : '05-scope'), { clip: { x: 0, y: 100, width: 1300, height: 600 } });
  const expected = await page.evaluate(() => window.__app.rows().slice(0, 14).filter((r) => r.description.includes('問合せ')).map((r) => r.id));
  console.log('範囲の中で 問合せ を含む行:', expected);
  // すべて置換
  await focusTo(page, (a) => a?.label === '置換後の文字', 'Shift+Tab');
  await page.keyboard.type('問い合わせ');
  await focusTo(page, (a) => a?.text === 'すべて置換');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('範囲ですべて置換:', await state(), fmt(await activeInfo(page)));
  const diffs = await page.evaluate(() => window.__app.rowsChangeLog.flatMap((e) => e.diffs.map((d) => d.id + ':' + d.key)));
  console.log('変わったセル:', diffs);
  const remain = await page.evaluate(() => window.__app.rows().filter((r) => r.description.includes('問合せ')).length);
  console.log('残り', remain);
  await shot(page, forced ? '05b-scope-after-forced' : '05b-scope-after', { clip: { x: 0, y: 100, width: 1300, height: 600 } });
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
