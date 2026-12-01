const { open, cell, SHOTS } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
(async () => {
  const { browser, page } = await open(BASE + (process.env.Q ?? '?auto=0&group=0'), { dpr: 2 });
  const ev = (fn, a) => page.evaluate(fn, a);
  await ev((N) => window.__c2.grid().applyRows((p) => p.map((r, i) => (i % 2 === 0 && (i < 12 || i > N) ? { ...r, countQty: 7 } : r))), process.env.N ? +process.env.N : 49980);
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + 'dot-top.png', clip: { x: 0, y: 170, width: 200, height: 150 } });
  await ev(() => window.__c2.grid().scrollToBottom());
  await page.waitForTimeout(500);
  const box = await page.locator('.ssg-total-row').first().boundingBox();
  await page.screenshot({ path: SHOTS + 'dot-bottom' + (process.env.N ?? '') + '.png', clip: { x: 0, y: box.y - 220, width: 200, height: 220 } });
  const m = await ev(() => { const rh = [...document.querySelectorAll('.ssg-row-header-cell--unsaved')].pop(); const cs = getComputedStyle(rh, '::before'); const ca = getComputedStyle(rh, '::after'); return { text: rh.textContent, w: rh.getBoundingClientRect().width, before: { content: cs.content, left: cs.left, width: cs.width }, after: { content: ca.content, left: ca.left, width: ca.width }, pad: getComputedStyle(rh).paddingLeft, align: getComputedStyle(rh).textAlign }; });
  console.log(JSON.stringify(m));
  await browser.close();
})();
