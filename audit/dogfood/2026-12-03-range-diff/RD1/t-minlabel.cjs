const { chromium } = require('playwright');
const { } = require('./helpers.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 620, height: 560 }, deviceScaleFactor: 2 });
  const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  for (const d of ['standard', 'compact']) {
    await page.goto(`http://localhost:5671/min/label.html?density=${d}`);
    await page.waitForSelector('.ssg-range-decoration-label');
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const out = [];
      for (const label of document.querySelectorAll('.ssg-range-decoration-label')) {
        const lr = label.getBoundingClientRect();
        const fr = label.parentElement.getBoundingClientRect();
        let hit = [];
        for (const span of document.querySelectorAll('.ssg-body-row .ssg-cell-value')) {
          const range = document.createRange(); range.selectNodeContents(span); 
          for (const t of range.getClientRects()) {
            const ix = Math.min(t.right, lr.right) - Math.max(t.left, lr.left); const iy = Math.min(t.bottom, lr.bottom) - Math.max(t.top, lr.top);
            if (ix > 0.5 && iy > 0.5) hit.push(`${span.closest('.ssg-body-row').dataset.rowKey}/${span.closest('[data-ssg-col-key]').dataset.ssgColKey}「${span.textContent}」${ix.toFixed(0)}x${iy.toFixed(1)}`);
          }
        }
        out.push(`${label.textContent} [${label.className.replace('ssg-range-decoration-label', '').trim() || 'left'}] label w=${Math.round(lr.width)} frame w=${Math.round(fr.width)} → ${hit.join(', ') || '重ならない'}`);
      }
      return out;
    });
    console.log(d, '\n  ' + r.join('\n  '));
    await page.screenshot({ path: `shots/min-label-${d}.png` });
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
