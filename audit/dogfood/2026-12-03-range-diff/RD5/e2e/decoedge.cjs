const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off`);
  await page.evaluate(() => { const a = window.__app; a.setExtra([
    { id: 'on-removed', rowKeys: ['S-00282'], columnKeys: ['staff'], label: '削除の行', color: '#ef4444' },
    { id: 'mixed', rowKeys: ['S-00281', 'S-00282', 'S-00283'], columnKeys: ['memo'], label: '3 行', color: '#0891b2' },
    { id: 'ghost', rowKeys: ['NOPE'], columnKeys: ['staff'], label: '無い行' },
    { id: 'ghostcol', rowKeys: ['S-00280'], columnKeys: ['nope'], label: '無い列' },
    { id: 'empty', rowKeys: [], columnKeys: ['staff'], label: '空' },
    { id: 'dup', rowKeys: ['S-00279'], columnKeys: ['staff'], label: '同じ id 1' },
    { id: 'dup', rowKeys: ['S-00278'], columnKeys: ['store'], label: '同じ id 2' },
  ]); a.flush(); });
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 282 * 36 - 250; });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration]')].map((e) => `${e.dataset.ssgRangeDecoration} top=${e.style.top} h=${e.style.height} label=${e.textContent}`));
  console.log(r.join('\n'));
  await shot(page, 'deco-edge');
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 2000));
  await browser.close();
})();
