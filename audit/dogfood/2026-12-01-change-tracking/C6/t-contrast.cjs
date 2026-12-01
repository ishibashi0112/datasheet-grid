// 色の付いたセル(カラースケールの濃い段 / 選択 / アクティブ)の上の三角のコントラスト
const L = require('./lib.cjs');
const { launch, cell } = L;
const dark = process.argv[2] === '1';
(async () => {
  const { browser, page } = await launch(`http://localhost:5626/?track=1&n=20000${dark ? '&dark=1' : ''}`, { dsf: 2, width: 1300, height: 700 });
  // 割引%の最大(29)・粗利率の最大(44.9)と最小(-15) を作る
  await cell(page, 1000001, 'discount').click(); await page.keyboard.type('29'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'margin').click(); await page.keyboard.type('44.9'); await page.keyboard.press('Enter');
  await cell(page, 1000003, 'margin').click(); await page.keyboard.type('-15'); await page.keyboard.press('Enter');
  await cell(page, 1000004, 'stock').click(); await page.keyboard.type('5'); await page.keyboard.press('Enter');
  // 範囲を選んで(選択の色の上の三角)
  await cell(page, 1000003, 'stock').click(); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  await page.mouse.move(5, 5); await page.waitForTimeout(800);
  const res = await page.evaluate(() => {
    const out = [];
    for (const c of document.querySelectorAll('.ssg-body-cell--unsaved')) {
      const m = c.querySelector('.ssg-unsaved-mark'); const cs = getComputedStyle(m); const bs = getComputedStyle(c);
      out.push({ col: c.getAttribute('data-ssg-col-key'), row: c.closest('[data-row-key]').getAttribute('data-row-key'), markBg: cs.backgroundColor, markBorder: cs.borderTopColor + ' ' + cs.borderLeftColor, cellBg: bs.backgroundColor, w: m.getBoundingClientRect().width, h: m.getBoundingClientRect().height, sel: c.getAttribute('aria-selected') });
    }
    return out;
  });
  console.log(JSON.stringify(res, null, 0));
  const boxes = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => { const r = c.getBoundingClientRect(); return { col: c.getAttribute('data-ssg-col-key'), x: r.x, y: r.y }; }));
  await page.screenshot({ path: `shots/contrast${dark ? '-dark' : ''}.png` });
  console.log(JSON.stringify(boxes));
  await browser.close();
})();
