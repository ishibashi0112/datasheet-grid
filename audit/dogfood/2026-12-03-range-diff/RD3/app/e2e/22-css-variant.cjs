const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const v = process.env.V;
  const { browser, page } = await open({ query: '?initial=imported&deco=200', dsf: 2 });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('P001002'), { align: 'center' }); });
  await sleep(700);
  const root = await page.locator('.ssg-root').boundingBox();
  await shot(page, '22-css-' + v, { clip: { x: root.x, y: root.y + 300, width: root.width, height: 200 } });
  await shot(page, '22-css-bar-' + v, { clip: { x: root.x, y: root.y + root.height - 40, width: 700, height: 40 } });
  const s = await page.evaluate(() => { const l = document.querySelector('.ssg-range-decoration-label'); const cs = l && getComputedStyle(l); const d = document.querySelector('.ssg-range-decoration--dashed'); const b = document.querySelector('.ssg-bar-diff-nav-btn'); return { label: cs && [cs.fontSize, cs.lineHeight, cs.padding, cs.borderRadius, cs.boxSizing], dashed: d && getComputedStyle(d).borderStyle, btn: b && [getComputedStyle(b).width, getComputedStyle(b).height, getComputedStyle(b).borderWidth, getComputedStyle(b).backgroundColor] }; });
  console.log(v, JSON.stringify(s));
  await browser.close();
})();
