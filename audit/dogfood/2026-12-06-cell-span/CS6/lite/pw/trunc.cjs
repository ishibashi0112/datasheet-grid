const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  await page.goto(`http://127.0.0.1:${process.argv[2] || 5766}/`);
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const desc = (e) => { const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return { cls: e.className, w: Math.round(b.width * 10) / 10, cw: e.clientWidth, sw: e.scrollWidth, pad: cs.paddingLeft + ' ' + cs.paddingRight, ov: cs.overflow, to: cs.textOverflow, ws: cs.whiteSpace }; };
    const out = {};
    for (const k of ['s1', 's10']) {
      const c = document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="date"]`);
      out[k] = { cell: desc(c), children: [...c.querySelectorAll('*')].map(desc), text: c.textContent };
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
