// シナリオ C: 選んだ範囲だけ
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  const sel = async () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')].length);
  // 順番 1: 範囲を選ぶ → Ctrl+H → 打つ → チェック
  await h.clickCell(page, 'SO-26-00001', 'customer');
  await h.clickCell(page, 'SO-26-00010', 'customer', { modifiers: ['Shift'] });
  log('選択セル数:', await sel(), await page.locator('.ssg-bottom-bar, [class*=bottom]').first().textContent().catch(() => ''));
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(500);
  log('打った後:', await h.findState(page), '選択セル数:', await sel());
  await page.locator('.ssg-find-bar-check input').click();
  await page.waitForTimeout(400);
  log('チェック後:', await h.findState(page), 'checked:', await page.locator('.ssg-find-bar-check input').isChecked());
  await h.shot(page, 'c-order1');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 順番 2: 範囲を選ぶ → Ctrl+H → チェック → 打つ
  await h.clickCell(page, 'SO-26-00001', 'customer');
  await h.clickCell(page, 'SO-26-00010', 'note', { modifiers: ['Shift'] });
  log('選択セル数(取引先〜備考 × 10 行):', await sel());
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar-check input').check();
  await page.waitForTimeout(300);
  log('チェック後(空の検索):', await h.findState(page));
  await page.locator('input[aria-label="検索文字列"]').click();
  await page.keyboard.type('(株)');
  await page.waitForTimeout(500);
  const exp = before.slice(0, 10).reduce((n, r) => n + (r.customer.includes('(株)') ? 1 : 0) + (r.note.includes('(株)') ? 1 : 0), 0);
  log('打った後:', await h.findState(page), '期待の件数', exp, '選択セル数:', await sel());
  await h.shot(page, 'c-order2');
  await page.screenshot({ path: h.SHOTS + 'c-order2-zoom.png', clip: { x: 0, y: 100, width: 1500, height: 480 } });
  await page.locator('input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  await h.replaceAllBtn(page);
  const r1 = await h.rows(page);
  const d = h.diff(before, r1);
  log('すべて置換後:', await h.findState(page), '差分', d.length, '範囲外の差分:', d.filter(s => { const id = Number(s.slice(6, 11)); return id > 10; }).length);
  await h.shot(page, 'c-after');
  // 並べ替えで外れるか
  await page.locator('input[aria-label="検索文字列"]').click();
  await page.keyboard.type('X'); await page.keyboard.press('Backspace');
  log('チェック状態(置換後):', await page.locator('.ssg-find-bar-check input').isChecked(), await h.findState(page));
  log('logs:', logs);
  await browser.close();
})();
