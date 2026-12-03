// 「選んだ範囲だけ」: 先にチェック → 打つ の順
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
  const theme = process.env.THEME;
  const tag = forced ? '-forced' : theme === 'dark' ? '-dark' : '';
  const { browser, page, logs } = await open({ query: '/?fail=0' + (theme ? '&theme=' + theme : ''), forcedColors: forced ? 'active' : 'none', dsf: 2 });
  const state = () => page.evaluate(() => {
    const b = document.querySelector('.ssg-root .ssg-find-bar');
    const ov = document.querySelector('.ssg-root .ssg-find-scope-overlay');
    return b ? { q: b.querySelector('.ssg-find-bar-input')?.value, count: b.querySelector('.ssg-find-bar-count')?.textContent, msg: b.querySelector('.ssg-find-bar-message')?.textContent, scope: b.querySelector('input[type=checkbox]')?.checked, overlay: document.querySelectorAll('.ssg-root .ssg-find-scope-overlay').length, ovStyle: ov ? getComputedStyle(ov).backgroundColor + ' / ' + getComputedStyle(ov).borderColor + ' ' + getComputedStyle(ov).borderStyle + ' ' + getComputedStyle(ov).outlineStyle : null } : { open: false };
  });
  await enterGrid(page);
  await page.keyboard.press('ArrowDown');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 13; i++) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  await focusTo(page, (a) => a?.type === 'checkbox' && a?.inFindBar);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  console.log('先にチェック:', await state());
  await focusTo(page, (a) => a?.label === '検索文字列', 'Shift+Tab');
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(400);
  console.log('打った:', await state());
  await shot(page, '06-scope' + tag, { clip: { x: 0, y: 100, width: 1300, height: 600 } });
  // ↓ で順送り(範囲の中だけか)
  const cur = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    cur.push(await page.evaluate(() => { const m = document.querySelector('.ssg-root .ssg-find-mark--current'); const cell = m?.closest('[role=gridcell]'); const row = cell?.closest('[role=row]'); return (row?.getAttribute('aria-rowindex') ?? '?') + ':' + (cell?.getAttribute('aria-colindex') ?? '?') + ' ' + document.querySelector('.ssg-root .ssg-find-bar-count')?.textContent; }));
  }
  console.log('Enter で順送り:', cur);
  await focusTo(page, (a) => a?.label === '置換後の文字');
  await page.keyboard.type('問い合わせ');
  await focusTo(page, (a) => a?.text === 'すべて置換');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('すべて置換:', await state(), fmt(await activeInfo(page)));
  const diffs = await page.evaluate(() => window.__app.rowsChangeLog.flatMap((e) => e.diffs.map((d) => d.id + ':' + d.key)));
  console.log('変わったセル:', diffs);
  await shot(page, '06b-scope-after' + tag, { clip: { x: 0, y: 100, width: 1300, height: 600 } });
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
