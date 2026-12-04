// ボタンから replaceAll → 保存(失敗 → 再保存)→ 保存中に直す → 元に戻す
const { open, shot, activeInfo } = require('./lib.cjs');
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
  const S = () => page.evaluate(() => ({
    status: document.querySelector('[data-testid=app-status]').textContent,
    changes: window.__app.main().getChanges().rowCount,
    cells: window.__app.main().getChanges().cellCount,
    server: window.__server.log.map((e) => `${e.ok ? 'ok' : 'NG'}:${e.items.length}`).join(','),
    unsavedMarks: document.querySelectorAll('main .ssg-body-cell--unsaved').length,
    msg: document.querySelector('main .ssg-find-bar-message')?.textContent,
  }));
  await focusTo(page, (a) => a?.text?.startsWith('「問合せ」'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('統一ボタン:', await S(), (await activeInfo(page)).label);
  await page.keyboard.press('Escape');
  // 保存を失敗させる
  await focusTo(page, (a) => a?.type === 'checkbox' && !a.inFindBar, 'Shift+Tab');
  await page.keyboard.press('Space');
  await focusTo(page, (a) => a?.text?.startsWith('保存'), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('失敗した保存:', await S());
  await focusTo(page, (a) => a?.text?.startsWith('保存'), 'Shift+Tab');
  await page.keyboard.press('Enter'); // 再保存(600ms)
  await page.waitForTimeout(100);
  // 保存中に別のセルを直す(マウスなしで: Tab でグリッドへ)
  await focusTo(page, (a) => a?.label === 'セルへの入力');
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('X');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const s2 = await S();
  console.log('保存中に直した後:', s2);
  const check = await page.evaluate(() => {
    const rows = window.__app.rows();
    const db = window.__server.db;
    const mism = rows.filter((r) => { const d = db.get(r.id); return Object.keys(r).some((k) => r[k] !== d[k]); }).map((r) => r.id);
    const ch = window.__app.main().getChanges();
    return { mismatchRows: mism, changesRows: ch.rows.map((r) => r.rowKey + ':' + r.columnKeys.join('/')) };
  });
  console.log('サーバーと画面の差:', check);
  // 元に戻す(保存済みの置換を戻す)
  await page.keyboard.press('Control+z'); // X の編集を戻す
  await page.keyboard.press('Control+z'); // 置換を戻す
  await page.waitForTimeout(300);
  console.log('2 回戻した後:', await S());
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
