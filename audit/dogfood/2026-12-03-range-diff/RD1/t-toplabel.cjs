const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 2 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await page.evaluate(() => { window.__app.placePresence('u-takahashi', 'S10-5100', 'q1'); window.__app.placePresence('u-sato', 'S10-5100', 'q3'); });
  await sleep(400);
  const r = await page.evaluate(() => {
    const out = [];
    for (const label of document.querySelectorAll('.ssg-range-decoration-label')) {
      const lr = label.getBoundingClientRect();
      for (const span of document.querySelectorAll('.ssg-body-row .ssg-cell-value')) {
        const range = document.createRange(); range.selectNodeContents(span); const t = range.getBoundingClientRect();
        const ix = Math.min(t.right, lr.right) - Math.max(t.left, lr.left); const iy = Math.min(t.bottom, lr.bottom) - Math.max(t.top, lr.top);
        if (ix > 0.5 && iy > 0.5) out.push(`名札「${label.textContent}」(${label.className.replace('ssg-range-decoration-label', '').trim()}) が ${span.closest('.ssg-body-row').dataset.rowKey}/${span.closest('[data-ssg-col-key]').dataset.ssgColKey}「${span.textContent}」の文字に ${ix.toFixed(1)}x${iy.toFixed(1)}px 重なる`);
      }
    }
    return out;
  });
  console.log(r.join('\n') || 'no overlaps');
  await page.screenshot({ path: 'shots/toplabel-overlap.png', clip: { x: 480, y: 215, width: 360, height: 60 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
