const { chromium } = require('playwright');
const path = require('path');
const { sleep } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto('http://localhost:5676/?view=orders&deco=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(800);
  const labels = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => { const r = l.getBoundingClientRect(); return { t: l.textContent, r: [r.left, r.top, r.right, r.bottom] }; }));
  for (const [i, l] of labels.entries()) {
    if (l.r[1] < 45 || l.r[3] > 750 || l.r[2] - l.r[0] < 1) continue;
    const [x1, y1, x2, y2] = l.r;
    await page.screenshot({ path: path.join(__dirname, '..', 'out', 'deco-pos', `label-${i}.png`), clip: { x: Math.max(0, x1 - 140), y: y1 - 40, width: x2 - x1 + 200, height: 90 } });
  }
  // 名札の下の文字の glyph の上端と名札の下端
  const detail = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => {
    const lr = l.getBoundingClientRect();
    const hits = [];
    for (const c of document.querySelectorAll('.ssg-body-cell')) {
      const cr = c.getBoundingClientRect();
      if (cr.right < lr.left || cr.left > lr.right || cr.bottom < lr.top || cr.top > lr.bottom) continue;
      const span = c.querySelector('.ssg-chip') || c;
      const sr = span.getBoundingClientRect();
      hits.push({ row: c.closest('.ssg-body-row')?.getAttribute('data-row-key'), col: c.getAttribute('data-ssg-col-key'), text: c.textContent.slice(0, 12), chipOrCell: [Math.round(sr.top), Math.round(sr.bottom)], cellTop: Math.round(cr.top) });
    }
    return { label: l.textContent, top: Math.round(lr.top), bottom: Math.round(lr.bottom), left: Math.round(lr.left), right: Math.round(lr.right), hits };
  }));
  console.log(JSON.stringify(detail, null, 0));
  await browser.close();
})();
