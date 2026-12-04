// 見た目: 要確認(破線 + 塗り)と変更の色、新商品の大きな枠(固定列をまたぐ)、名札、▲▼、ダーク
const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200', dsf: 2, colorScheme: process.env.DARK ? 'dark' : 'light' });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(1000);
  const sfx = process.env.DARK ? '-dark' : '';
  const review = await page.evaluate(() => { const d = document.querySelector('[data-ssg-range-decoration="review"]'); return d ? d.outerHTML.slice(0, 300) : null; });
  console.log('review in DOM (top)', review);
  // 要確認の最初の行へ
  const first = await page.evaluate(() => {
    const before = new Map(window.__app.baseline().map((r) => [r.code, r]));
    return window.__app.rows().find((r) => { const o = before.get(r.code); return o?.price && r.price != null && Math.abs(r.price - o.price) / o.price > 0.3; })?.code;
  });
  console.log('first review row', first);
  await page.evaluate((k) => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex(k), { align: 'center' }); }, first);
  await sleep(700);
  const root = await page.locator('.ssg-root').boundingBox();
  await shot(page, '19-review' + sfx, { clip: { x: root.x, y: root.y + 300, width: root.width, height: 260 } });
  // 新商品の枠の先頭
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('P100001'), { align: 'center' }); });
  await sleep(700);
  await shot(page, '19-newblock' + sfx);
  const frames = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration="new-block"]')].map((d) => { const b = d.getBoundingClientRect(); return { cls: d.className, label: d.querySelector('.ssg-range-decoration-label')?.textContent ?? null, rect: [b.left, b.top, b.width, b.height].map(Math.round), pane: d.closest('[data-pane]')?.getAttribute('data-pane') ?? d.parentElement?.className }; }));
  console.log('new-block frames', JSON.stringify(frames));
  // 下部バーと ▲▼
  await shot(page, '19-bar' + sfx, { clip: { x: root.x, y: root.y + root.height - 40, width: 700, height: 40 } });
  // 前の値も出す
  await page.click('[data-testid=opt-original]');
  await page.evaluate((k) => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex(k), { align: 'center' }); }, first);
  await sleep(700);
  await shot(page, '19-original' + sfx, { clip: { x: root.x, y: root.y + 300, width: root.width, height: 260 } });
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
