const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  // 第一営業部(2)の責任者〜第一営業部の第三課(5)を選び、第一営業部を閉じる(選択は親と子にまたがる)
  await L.clickCell(page, 'sales', 'manager');
  await page.keyboard.down('Shift'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift');
  const s0 = await g(() => ({ sel: window.__app.grid().getSelection(), ac: window.__app.grid().getActiveCell() }));
  await g(() => window.__app.grid().setTreeRowOpen('sales-d1', false));
  await page.waitForTimeout(400);
  const s1 = await g(() => ({ sel: window.__app.grid().getSelection(), ac: window.__app.grid().getActiveCell() }));
  console.log('営業本部〜第一営業部 第三課を選んで第一営業部を閉じる', JSON.stringify(s0), '→', JSON.stringify(s1));
  await L.shot(page, '27-straddle-collapse.png');
  // アンカー(アクティブセル)が子にあるとき: 第一課(3)から上へ 営業本部(1)まで選んで閉じる
  await g(() => window.__app.grid().setTreeRowOpen('sales-d1', true));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'sales-d1-s2', 'manager');
  await page.keyboard.down('Shift'); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp'); await page.keyboard.up('Shift');
  const s2 = await g(() => ({ sel: window.__app.grid().getSelection(), ac: window.__app.grid().getActiveCell() }));
  await g(() => window.__app.grid().setTreeRowOpen('sales-d1', false));
  await page.waitForTimeout(400);
  const s3 = await g(() => ({ sel: window.__app.grid().getSelection(), ac: window.__app.grid().getActiveCell() }));
  console.log('第二課から営業本部まで(アンカーが子)を選んで第一営業部を閉じる', JSON.stringify(s2), '→', JSON.stringify(s3));
  console.log(logs.join('\n'));
  await browser.close();
})();
