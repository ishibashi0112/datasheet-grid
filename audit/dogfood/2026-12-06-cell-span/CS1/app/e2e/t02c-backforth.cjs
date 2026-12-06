const { open, pt, state, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  const seq = async (label, rk, ck, keys) => {
    await page.evaluate(() => window.__grid.scrollToRow(0)); await page.waitForTimeout(200);
    const p = await pt(page, rk, ck); await page.mouse.click(p.x, p.y); await page.waitForTimeout(100);
    const res = [];
    for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(100); const s = await state(page); res.push(`${k}→${JSON.stringify(s.sel.range)}`); }
    console.log(label, '\n  ' + res.join('\n  '));
  };
  await seq('役職20 ← →', 20, 'role', ['Shift+ArrowLeft', 'Shift+ArrowRight']);
  await seq('内線2 ← →', 2, 'ext', ['Shift+ArrowLeft', 'Shift+ArrowRight']);
  await seq('役職10 ← → (チーム 1-39)', 10, 'role', ['Shift+ArrowLeft', 'Shift+ArrowRight']);
  await seq('役職10 ←← →→', 10, 'role', ['Shift+ArrowLeft', 'Shift+ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowRight']);
  await seq('氏名10 ↑ ↓ (縦は結合なし)', 10, 'name', ['Shift+ArrowUp', 'Shift+ArrowDown']);
  await seq('入社日 5 → → ← ← (在籍 5-12 結合へ)', 6, 'joinedAt', ['Shift+ArrowRight', 'Shift+ArrowLeft']);
  await seq('メモ 6 ←← →→ (在籍 5-12)', 6, 'memo', ['Shift+ArrowLeft', 'Shift+ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowRight']);
  await browser.close();
})();
