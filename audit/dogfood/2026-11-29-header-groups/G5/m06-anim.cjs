// 最小再現: 横にスクロールした状態で行のグループを開閉 → アニメの途中に中央の列の中身が固定列の上に出るか
const { open, shot, box } = require('./lib.cjs');
const url = process.argv[2] || 'http://127.0.0.1:5605/min.html?case=anim';
const tag = process.argv[3] || 'new';
(async () => {
  const { browser, page, logs } = await open({ url, viewport: { width: 1000, height: 600 } });
  const sc = await box(page, '.ssg-scroll-container');
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 900));
  await page.waitForTimeout(400);
  await page.click('.ssg-group-toggle');
  await page.waitForTimeout(500);
  await page.click('.ssg-group-toggle');
  await page.waitForTimeout(70);
  await shot(page, `m06-anim-${tag}-70ms`, { x: 0, y: 0, width: 1000, height: 500 });
  // 左の固定列の上に中央の列の文字(「n-m」の形)が出ているか
  const ghosts = await page.evaluate(() => {
    const left = document.querySelector('.ssg-body-row[data-pane="left"]')?.getBoundingClientRect();
    const out = [];
    document.querySelectorAll('.ssg-body-row[data-pane="center"] .ssg-body-cell').forEach((c) => {
      const r = c.getBoundingClientRect();
      const op = getComputedStyle(c.closest('.ssg-body-row')).opacity;
      if (left && r.right > 0 && r.left < left.right - 5 && /\d+-\d+/.test(c.textContent)) out.push(`${c.textContent}@${Math.round(r.left)} op=${op}`);
    });
    return out.slice(0, 6);
  });
  console.log(tag, 'center cells left of the pinned edge:', ghosts.length ? ghosts.join(', ') : 'none');
  await browser.close();
})();
