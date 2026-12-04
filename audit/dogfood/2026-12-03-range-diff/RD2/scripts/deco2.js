const { open, shot } = require('./common');
const decoCheck = require('./deco-check');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page, logs } = await open('/');
  const g = (fn, arg) => page.evaluate(fn, arg);
  const labelInfo = () => g(() => [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => { const b = l.getBoundingClientRect(); const d = l.closest('.ssg-range-decoration').getBoundingClientRect(); const hdr = document.querySelector('[role=columnheader]').getBoundingClientRect(); const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { id: l.parentElement.getAttribute('data-ssg-range-decoration'), label: [b.left, b.top, b.width, b.height].map(Math.round), frameTop: Math.round(d.top), headerBottom: Math.round(hdr.bottom), visibleTopEl: top?.className?.toString().slice(0, 40) }; }));
  // 1) 枠の行が見えている一番上の行のとき
  await g(() => window.__rd2.grid().setScrollPosition({ top: 55 * 36 }));
  await sleep(500);
  console.log('row56 at top:', JSON.stringify(await labelInfo()));
  await page.screenshot({ path: '../shots/deco-toprow.png', clip: { x: 88, y: 180, width: 1104, height: 200 } });
  // 2) 表の一番上の行(index 0)に枠
  await g(() => window.__rd2.grid().setScrollPosition({ top: 0 }));
  // 3) 降順
  await g(() => window.__rd2.grid().applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await sleep(600);
  const vi = await g(() => window.__rd2.grid().getViewRowIndex('SKU-0056'));
  await g((v) => window.__rd2.grid().setScrollPosition({ top: Math.max(0, v - 4) * 36 }), vi);
  await sleep(600);
  console.log('sorted: SKU-0056 view', vi, JSON.stringify(await decoCheck(page)));
  // Price review のまとまり
  const vp = await g(() => window.__rd2.grid().getViewRowIndex('SKU-0035'));
  await g((v) => window.__rd2.grid().setScrollPosition({ top: Math.max(0, v - 4) * 36 }), vp);
  await sleep(500);
  console.log('sorted: SKU-0035 view', vp, JSON.stringify(await decoCheck(page)), 'labels', JSON.stringify(await labelInfo()));
  await g(() => window.__rd2.grid().applyState({ sort: [] }));
  await sleep(500);
  // 4) Price review: 名札は最初の枠だけ。最初の枠が上に流れたら?
  const priceRows = await g(() => { const base = new Map(window.__rd2.baseline().map((r) => [r.sku, r])); return window.__rd2.rows().filter((r) => base.get(r.sku) && base.get(r.sku).unitPrice !== r.unitPrice).map((r) => r.sku); });
  console.log('price review rows', priceRows.join(','));
  for (const k of priceRows.slice(0, 3)) {
    const v = await g((kk) => window.__rd2.grid().getViewRowIndex(kk), k);
    await g((t) => window.__rd2.grid().setScrollPosition({ top: t }), (v - 1) * 36);
    await sleep(400);
    const frames = await g(() => [...document.querySelectorAll('[data-ssg-range-decoration="price-review"]')].map((d) => ({ top: Math.round(d.getBoundingClientRect().top), label: !!d.querySelector('.ssg-range-decoration-label') })));
    console.log(`scrolled so ${k} is 2nd row: frames`, JSON.stringify(frames), JSON.stringify(await decoCheck(page)));
  }
  // 5) 横スクロール + 縦スクロール
  await page.mouse.move(700, 450);
  await page.mouse.wheel(300, 0); await sleep(400);
  console.log('hscroll', JSON.stringify(await decoCheck(page)));
  // 6) 動く飾り: 滑るか
  await g(() => window.__rd2.grid().setScrollPosition({ top: 0 }));
  await page.click('[data-testid=moving]');
  await sleep(300);
  const tr = await g(() => { const d = document.querySelector('[data-ssg-range-decoration="counter-sato"]'); return d && { transition: getComputedStyle(d).transition, style: d.getAttribute('style') }; });
  console.log('moving deco', JSON.stringify(tr));
  const samples = [];
  for (let i = 0; i < 30; i++) { samples.push(await g(() => { const d = document.querySelector('[data-ssg-range-decoration="counter-sato"]'); return d ? Math.round(d.getBoundingClientRect().top * 10) / 10 : null; })); await sleep(60); }
  console.log('top over time', samples.join(' '));
  console.log('deco check moving', JSON.stringify(await decoCheck(page)));
  await shot(page, 'deco-moving');
  console.log(logs.join('\n'));
  await browser.close();
})();
