// Shift+クリック と Shift+矢印 で範囲を広げて縮める
const { open, shot, pt, state } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const rec = async (label) => {
    const s = await state(page);
    const bar = await page.evaluate(() => document.querySelector('.ssg-bottom-bar, [class*=bottom-bar]')?.textContent);
    out.push(`${label}: active=${JSON.stringify(s.active)} sel=${JSON.stringify(s.sel.range ?? s.sel)} bar=${bar}`);
  };
  const click = async (rk, ck, mods = []) => {
    const p = await pt(page, rk, ck);
    for (const m of mods) await page.keyboard.down(m);
    await page.mouse.click(p.x, p.y);
    for (const m of mods.reverse()) await page.keyboard.up(m);
    await page.waitForTimeout(120);
  };
  await click(5, 'name'); await rec('氏名5 を押す');
  await click(10, 'team', ['Shift']); await rec('Shift+チーム10');
  await shot(page, 't02-shift-click');
  await page.keyboard.press('Shift+ArrowLeft'); await page.waitForTimeout(100); await rec('Shift+←');
  await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(100); await rec('Shift+→');
  await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(100); await rec('Shift+→ 2');
  await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(100); await rec('Shift+↓');
  await page.keyboard.press('Shift+ArrowUp'); await page.waitForTimeout(100); await rec('Shift+↑');
  // 結合の無い所から始めて Shift+← で結合へ
  await click(20, 'role'); await rec('役職20 を押す');
  await page.keyboard.press('Shift+ArrowLeft'); await page.waitForTimeout(100); await rec('Shift+← (チームへ)');
  await shot(page, 't02-shift-left-into-team');
  await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(100); await rec('Shift+→ (戻す)');
  await page.keyboard.press('Shift+ArrowLeft'); await page.waitForTimeout(100);
  await page.keyboard.press('Shift+ArrowLeft'); await page.waitForTimeout(100); await rec('Shift+←← (部署へ)');
  await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(100); await rec('Shift+↓ (部署へ広げた後)');
  await page.keyboard.press('Shift+ArrowUp'); await page.waitForTimeout(100);
  await page.keyboard.press('Shift+ArrowUp'); await page.waitForTimeout(100); await rec('Shift+↑↑');
  // 在籍の結合
  console.log(out.join('\n')); out.length = 0; await page.evaluate(() => window.__grid.scrollToRow(0)); await page.waitForTimeout(300);
  await click(2, 'ext'); await rec('内線2');
  await page.keyboard.press('Shift+ArrowLeft'); await page.waitForTimeout(100); await rec('Shift+← (在籍 1-3 結合)');
  await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(100); await rec('Shift+↓');
  await page.keyboard.press('Shift+ArrowDown'); await page.waitForTimeout(100); await rec('Shift+↓ 2');
  await page.keyboard.press('Shift+ArrowUp'); await page.waitForTimeout(100); await rec('Shift+↑');
  await page.keyboard.press('Shift+ArrowUp'); await page.waitForTimeout(100); await rec('Shift+↑ 2');
  await shot(page, 't02-active-merge');
  // マウスでドラッグして範囲
  const a = await pt(page, 3, 'joinedAt'); const b = await pt(page, 8, 'team');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(150); await rec('ドラッグ 入社日3→チーム8');
  console.log(out.join('\n'));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
