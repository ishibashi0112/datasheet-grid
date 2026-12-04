const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 1 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  const keys = await page.evaluate(() => window.__app.rows().map((r) => r.code));
  // 下の方の行に人を置き、合計行の下に半分隠れる位置へスクロール
  await page.evaluate((k) => { window.__app.placePresence('u-sato', k[20], 'q2'); window.__app.placePresence('u-suzuki', k[21], 'memo'); window.__app.placePresence('u-takahashi', k[599], 'q1'); }, keys);
  await sleep(300);
  // 行 20 が合計行の上端に半分かかる位置
  const info = await page.evaluate(() => {
    const s = document.querySelector('.ssg-scroll-container');
    const total = document.querySelector('.ssg-total-row').getBoundingClientRect();
    const row = document.querySelector('.ssg-body-row[data-row-key="S10-5300"]');
    return { st: s.scrollTop, totalTop: total.top };
  });
  // 行 20(S10-5300)の上端 = 222 + 20*36 - scrollTop。合計行の上端 816 にかかるように: 222+720 - st = 800 → st=142
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 142; });
  await sleep(500);
  await page.screenshot({ path: 'shots/bottom-01-under-total.png', clip: { x: 0, y: 700, width: 1440, height: 200 } });
  await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); s.scrollTop = s.scrollHeight; });
  await sleep(500);
  await page.screenshot({ path: 'shots/bottom-02-last-row.png', clip: { x: 0, y: 640, width: 1440, height: 260 } });
  const r = await page.evaluate(() => { const f = document.querySelector('[data-ssg-range-decoration="user-u-takahashi"]').getBoundingClientRect(); const t = document.querySelector('.ssg-total-row').getBoundingClientRect(); const c = document.querySelector('.ssg-body-row[data-row-key="Q70-5100"]'); return { frame: [f.top, f.bottom], total: [t.top, t.bottom] }; });
  console.log(JSON.stringify(info), JSON.stringify(r));
  console.log(logs.join('\n'));
  await browser.close();
})();
