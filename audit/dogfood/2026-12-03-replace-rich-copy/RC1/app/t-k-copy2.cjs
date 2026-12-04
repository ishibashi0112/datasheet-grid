// シナリオ K: 範囲のいろいろなコピー・見出しつきの貼り直し・切り取り
const h = require('./h.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  const strip = (html) => html.replace(/ style="[^"]*"/g, '');
  // K1: グループの一部(単価〜状態)
  await h.clickCell(page, 'SO-26-00001', 'unitPrice');
  await h.clickCell(page, 'SO-26-00002', 'status', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  let c = await h.readClip(page);
  log('K1 TSV:', JSON.stringify(c['text/plain']));
  log('K1 HTML(style 抜き):', strip(c['text/html']));
  // K2: 1 セルだけ
  await h.clickCell(page, 'SO-26-00003', 'customer');
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  c = await h.readClip(page);
  log('K2 1 セル TSV:', JSON.stringify(c['text/plain']), 'HTML:', strip(c['text/html'] || ''));
  // K3: 見出しつきでコピーしてすぐ下の行へ貼り直す(見出しは飛ばす?)
  await h.clickCell(page, 'SO-26-00001', 'customer');
  await h.clickCell(page, 'SO-26-00002', 'item', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  await h.clickCell(page, 'SO-26-00011', 'customer');
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  let r = await h.rows(page);
  log('K3 すぐ貼り直し:', h.diff(before, r));
  // K4: 並べ替えてから貼る(見出しも値として入る?)
  await page.locator('[role=columnheader]', { hasText: '品名' }).first().click(); await page.waitForTimeout(500);
  const r4b = await h.rows(page);
  await h.clickCell(page, 'SO-26-00020', 'customer');
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  r = await h.rows(page);
  log('K4 並べ替えの後に貼る:', h.diff(r4b, r));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // 並べ替えを戻す
  await page.locator('[role=columnheader]', { hasText: '品名' }).first().click(); await page.waitForTimeout(300);
  await page.locator('[role=columnheader]', { hasText: '品名' }).first().click(); await page.waitForTimeout(300);
  // K5: 切り取り(見出しなし・HTML あり?)
  const r5b = await h.rows(page);
  await h.clickCell(page, 'SO-26-00030', 'note');
  await h.clickCell(page, 'SO-26-00031', 'note', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+x'); await page.waitForTimeout(300);
  c = await h.readClip(page);
  log('K5 切り取り TSV:', JSON.stringify(c['text/plain']), 'HTML:', strip(c['text/html'] || '(なし)'));
  await h.clickCell(page, 'SO-26-00040', 'note');
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  log('K5 切り取って貼る:', h.diff(r5b, await h.rows(page)));
  // K6: 行番号を押して行全体
  await page.locator('[data-row-key="SO-26-00004"] .ssg-row-header-cell').first().click();
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  c = await h.readClip(page);
  log('K6 行全体 TSV:', JSON.stringify(c['text/plain']));
  // K7: 列見出しを押して列全体(2000 行)
  await page.locator('[role=columnheader]', { hasText: '状態' }).first().click({ position: { x: 20, y: 10 } });
  // 状態の見出しのクリックは並べ替え? → 選択の仕方を確認
  await page.waitForTimeout(300);
  log('K7 状態の見出しクリック後の選択:', await page.locator('.ssg-bottom-bar').textContent().catch(() => '?'));
  log('logs:', logs);
  await browser.close();
})();
