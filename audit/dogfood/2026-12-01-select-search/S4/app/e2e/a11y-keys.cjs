const { open, shot, clickCell, cellText } = require('./lib.cjs');
async function state(page) {
  return page.evaluate(() => {
    const input = document.activeElement;
    const ad = input?.getAttribute('aria-activedescendant');
    const el = ad ? document.getElementById(ad) : null;
    const opts = [...document.querySelectorAll('[role="option"]')];
    const sc = document.querySelector('.ssg-select-editor-scroller');
    return {
      role: input?.getAttribute('role'), value: input?.value, selStart: input?.selectionStart, selEnd: input?.selectionEnd,
      ad, adExists: !!el, adText: el?.textContent, adSelected: el?.getAttribute('aria-selected'), adPos: el?.getAttribute('aria-posinset'), adSize: el?.getAttribute('aria-setsize'),
      adVisible: el && sc ? (() => { const r = el.getBoundingClientRect(), s = sc.getBoundingClientRect(); return r.top >= s.top - 1 && r.bottom <= s.bottom + 1; })() : null,
      nRendered: opts.length, firstPos: opts[0]?.getAttribute('aria-posinset'), lastPos: opts.at(-1)?.getAttribute('aria-posinset'),
      selectedCount: opts.filter(o => o.getAttribute('aria-selected') === 'true').length,
      scrollTop: sc?.scrollTop,
    };
  });
}
(async () => {
  const { browser, page, logs } = await open();
  // 行 300 件の中の IN-00005 の設備は何か
  console.log('cell before', await cellText(page, 'IN-00005', 'equipmentId'));
  await clickCell(page, 'IN-00005', 'equipmentId');
  await page.keyboard.press('F2');
  await page.waitForTimeout(300);
  console.log('F2', await state(page));
  await shot(page, '02-F2-open');
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
  console.log('Down', await state(page));
  await page.keyboard.press('PageDown'); await page.waitForTimeout(150);
  console.log('PageDown', await state(page));
  await page.keyboard.press('PageDown'); await page.waitForTimeout(150);
  console.log('PageDown2', await state(page));
  await page.keyboard.press('PageUp'); await page.waitForTimeout(150);
  console.log('PageUp', await state(page));
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(100);
  console.log('Up', await state(page));
  // 一覧をホイールでスクロール
  const sc = await page.locator('.ssg-select-editor-scroller').boundingBox();
  await page.mouse.move(sc.x + sc.width / 2, sc.y + sc.height / 2);
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(300);
  const afterWheel = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map(o => ({ pos: +o.getAttribute('aria-posinset'), top: parseFloat(o.style.top), size: o.getAttribute('aria-setsize') })));
  console.log('wheel', await state(page));
  console.log('posinset consistent:', afterWheel.every(o => o.pos === Math.round(o.top / 28) + 1), afterWheel.slice(0, 3), afterWheel.at(-1));
  await shot(page, '02b-wheel');
  // ホイールの後に ↓ を押すとどこへ行く?
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  console.log('Down after wheel', await state(page));
  // 最後まで End? → Home/End はカーソル
  await page.keyboard.press('End'); await page.waitForTimeout(100);
  console.log('End', await state(page));
  // 一番下まで PageDown を連打
  for (let i = 0; i < 120; i++) await page.keyboard.press('PageDown');
  await page.waitForTimeout(200);
  console.log('PageDown x120', await state(page));
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
  console.log('Down at end', await state(page));
  await shot(page, '02c-end');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('after Esc cell', await cellText(page, 'IN-00005', 'equipmentId'), await page.evaluate(() => document.activeElement?.className));
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
