// 下書きのまま有効な外のボタンを押したときの順番
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  await L.clickCell(page, 'o-5', 'qty'); await page.keyboard.type('55'); await page.keyboard.press('Enter');
  await L.addOrder(page, { customer: 'C-002', code: 'NUT-M6', name: '六角ナット M6', qty: 20, price: 6, enter: false });
  await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__t = [];
    const g = () => { const c = window.__app.grid().getChanges(); return `rows=${window.__app.rows().length} added=${c.addedCount} draft=${document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row')}`; };
    for (const ev of ['pointerdown', 'mousedown', 'focusout', 'focusin', 'pointerup', 'mouseup', 'click']) {
      window.addEventListener(ev, (e) => window.__t.push(`${performance.now().toFixed(0)} ${ev} target=${e.target.tagName}${e.target.getAttribute?.('data-testid') ? '#' + e.target.getAttribute('data-testid') : ''} ${g()}`), true);
    }
    const ro = new MutationObserver(() => {}); ro.observe(document.body, { subtree: true, childList: true });
    let last = window.__app.rows().length;
    const tick = () => { const n = window.__app.rows().length; if (n !== last) { window.__t.push(`${performance.now().toFixed(0)} rows changed ${last}→${n}`); last = n; } requestAnimationFrame(tick); };
    tick();
  });
  const b2 = await page.locator('[data-testid=add]').boundingBox(); // 「行を追加」ではなく保存と同じ形の有効なボタン(副作用なし)を使う → 再読み込み? 保存?
  const s = await page.locator('[data-testid=save]').boundingBox();
  await page.evaluate(() => { window.__server.forceNext = 'ok'; });
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up();
  await page.waitForTimeout(100);
  p((await page.evaluate(() => window.__t)).join('\n'));
  p('log', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 1))));
  await browser.close();
})();
