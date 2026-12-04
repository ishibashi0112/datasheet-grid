const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 2 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  const cell = (rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  // 確認中の左上のセルと、佐藤のいるセル(S10-5110 1Q → place)を直す
  await page.evaluate(() => window.__app.placePresence('u-sato', 'S10-5110', 'q1'));
  await page.evaluate(() => window.__app.placePresence('u-suzuki', 'S10-5110', 'account'));
  await sleep(300);
  for (const [rk, ck, v] of [['S10-5130', 'q2', '3000'], ['S10-5110', 'q1', '5000'], ['S10-5110', 'account', '賞与(冬)']]) {
    const b = await cell(rk, ck).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.keyboard.type(v);
    await page.keyboard.press('Enter');
    await sleep(150);
  }
  await page.mouse.click(60, 830);
  await sleep(300);
  // 三角の要素が名札の下にあるか
  const r = await page.evaluate(() => {
    const out = [];
    for (const mark of document.querySelectorAll('.ssg-unsaved-mark')) {
      const mr = mark.getBoundingClientRect();
      for (const label of document.querySelectorAll('.ssg-range-decoration-label')) {
        const lr = label.getBoundingClientRect();
        const ix = Math.max(0, Math.min(mr.right, lr.right) - Math.max(mr.left, lr.left));
        const iy = Math.max(0, Math.min(mr.bottom, lr.bottom) - Math.max(mr.top, lr.top));
        if (ix * iy > 0) out.push(`${mark.closest('[data-ssg-col-key]').dataset.ssgColKey}@${mark.closest('.ssg-body-row').dataset.rowKey} 三角 ${Math.round(mr.width)}x${Math.round(mr.height)} が 名札「${label.textContent}」に ${Math.round(ix)}x${Math.round(iy)} 隠れる`);
      }
    }
    return out;
  });
  console.log(r.join('\n'));
  await page.screenshot({ path: 'shots/zoom-label-covers-mark.png', clip: { x: 330, y: 250, width: 400, height: 130 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
