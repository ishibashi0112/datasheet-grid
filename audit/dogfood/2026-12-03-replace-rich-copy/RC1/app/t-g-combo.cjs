// シナリオ G: フィルター中のすべて置換 / 並べ替え中の置換 / 検証(reject・mark)
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  // G1: 全体フィルター「段ボール」中のすべて置換
  await page.locator('input[placeholder="グローバルフィルター"]').click();
  await page.keyboard.type('段ボール');
  await page.waitForTimeout(800);
  const visible = before.filter(r => Object.values(r).some(v => String(v).includes('段ボール')));
  const expHits = visible.reduce((n, r) => n + (r.customer.includes('(株)') ? 1 : 0) + (r.note.includes('(株)') ? 1 : 0), 0);
  await h.clickCell(page, await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane=center]').dataset.rowKey), 'item');
  await h.openReplace(page, '(株)', '株式会社');
  log('G1 フィルター中:', await h.findState(page), '期待', expHits, '見えている行', visible.length);
  await h.replaceAllBtn(page);
  let r1 = await h.rows(page);
  let d1 = h.diff(before, r1);
  const visIds = new Set(visible.map(r => r.id));
  log('  後:', await h.findState(page), '差分', d1.length, 'フィルター外の差分', d1.filter(s => !visIds.has(s.slice(0, 11))).length);
  await page.keyboard.press('Escape').catch(() => {});
  await page.locator('input[placeholder="グローバルフィルター"]').fill('');
  await page.waitForTimeout(600);
  // G2: 取引先で並べ替えて、置換を Enter で 1 件ずつ(置換で行が並び替わる)
  await page.locator('[role=columnheader]', { hasText: '取引先' }).first().click();
  await page.waitForTimeout(600);
  // 並べ替えたか確認
  log('G2 並べ替え後の先頭:', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane=center]')].slice(0, 3).map(r => r.querySelector('[data-ssg-col-key=customer]')?.textContent)));
  const r2b = await h.rows(page);
  await h.clickCell(page, await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane=center]').dataset.rowKey), 'item');
  await h.openReplace(page, '(株)青葉', '株式会社青葉');
  log('  当たり:', await h.findState(page));
  const seq = [];
  for (let i = 0; i < 6; i++) { const s = await h.findState(page); seq.push(s.act + ' ' + s.count); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
  const r2 = await h.rows(page);
  log('  Enter 6 回の当たりの移り:', seq, '置換されたセル数', h.diff(r2b, r2).length, await h.findState(page));
  await page.keyboard.press('Escape');
  // G3: reject の列(取引先は空にできない)
  const r3b = await h.rows(page);
  await h.openReplace(page, '有限会社高橋物産', '');
  log('G3 空へ置換(reject):', await h.findState(page));
  await page.locator('input[aria-label="置換後の文字"]').press('Enter'); await page.waitForTimeout(300);
  log('  Enter 後:', await h.findState(page));
  await h.replaceAllBtn(page);
  log('  すべて置換後:', await h.findState(page), '差分', h.diff(r3b, await h.rows(page)).length);
  // G4: mark の列(備考 30 文字まで)
  const r4b = await h.rows(page);
  await h.openReplace(page, '午前中着指定', '午前中着指定(不在時は宅配ボックスへ。インターホンは鳴らさないでください)');
  await h.replaceAllBtn(page);
  const r4 = await h.rows(page);
  log('G4 長い文字へ(mark):', await h.findState(page), '差分', h.diff(r4b, r4).length, '無効セル', await page.evaluate(() => window.__rc1.grid().getInvalidCells().length));
  await page.keyboard.press('Escape');
  await page.locator('[data-testid=save]').click(); await page.waitForTimeout(300);
  log('  保存を押した:', await page.locator('[data-testid=message]').textContent().catch(() => null));
  log('logs:', logs);
  await browser.close();
})();
