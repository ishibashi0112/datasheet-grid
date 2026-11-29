// 等倍と transform: scale(0.8) の箱の中で: グループの見出しを押す / Shift+押す / 押したまま横へ / 右端を引いて幅 / 開閉ボタン
const { open, shot, box, drag } = require('./lib.cjs');
const url = process.argv[2] || 'http://127.0.0.1:5605/';
const tag = process.argv[3] || 'x1';
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const selInfo = (page) =>
  page.evaluate(() => {
    const keys = new Set();
    document.querySelectorAll('.ssg-body-cell[aria-selected="true"]').forEach((c) => keys.add(c.dataset.ssgColKey));
    return [...keys].join(',');
  });
const widths = (page, keys) =>
  page.evaluate((keys) => keys.map((k) => { const e = document.querySelector(`.ssg-header-row [data-ssg-col-key="${k}"]`); return e ? Math.round(e.getBoundingClientRect().width) : null; }).join(','), keys);
(async () => {
  const { browser, page, logs } = await open({ url, init: resetOnce });
  await page.evaluate((sl) => (document.querySelector('.ssg-scroll-container').scrollLeft = sl), url.includes('scale') ? 650 : 900);
  await page.waitForTimeout(400);
  // 2 月のグループの名前を押す
  const feb = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
  await page.mouse.click(feb.x + feb.width / 2, feb.y + feb.height / 2);
  await page.waitForTimeout(300);
  console.log(tag, 'click feb ->', await selInfo(page));
  // Shift + 3 月
  const mar = await box(page, '.ssg-col-group-cell[data-ssg-col-group="mar"]');
  await page.keyboard.down('Shift');
  await page.mouse.click(mar.x + 30, mar.y + mar.height / 2);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log(tag, 'shift+click mar ->', await selInfo(page));
  // 押したまま 1 月 → 2 月へ
  const jan = await box(page, '.ssg-col-group-cell[data-ssg-col-group="jan"]');
  const leftEdge = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row[data-pane="left"]').getBoundingClientRect(); return r.right; });
  const jx = Math.max(jan.x + 30, leftEdge + 80);
  console.log(tag, 'drag start hit', await page.evaluate((p) => { const e = document.elementFromPoint(p.x, p.y); return `${e.className}|${e.closest('[data-ssg-col-group]')?.dataset.ssgColGroup}`; }, { x: jx, y: jan.y + jan.height / 2 }));
  await drag(page, { x: jx, y: jan.y + jan.height / 2 }, { x: feb.x + 40, y: feb.y + feb.height / 2 });
  await page.waitForTimeout(300);
  console.log(tag, 'drag jan->feb ->', await selInfo(page));
  // 2 月の右端を引いて幅を広げる
  const febKeys = ['w20270201', 'w20270208', 'w20270215', 'w20270222', 'febTotal'];
  const before = await widths(page, febKeys);
  const f2 = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
  const edge = { x: f2.x + f2.width - 2, y: f2.y + f2.height / 2 };
  const hit = await page.evaluate((p) => { const e = document.elementFromPoint(p.x, p.y); return `${e.tagName}.${e.className}`; }, edge);
  await drag(page, edge, { x: edge.x + 74 * (url.includes('scale') ? 0.8 : 1), y: edge.y });
  await page.waitForTimeout(400);
  console.log(tag, `resize feb edge (hit ${hit}) widths ${before} -> ${await widths(page, febKeys)}`);
  await shot(page, `16-${tag}-after-resize`, { x: 0, y: 40, width: 1400, height: 300 });
  // ダブルクリックで自動調整(グループの右端)
  const f3 = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
  await page.mouse.dblclick(f3.x + f3.width - 2, f3.y + f3.height / 2);
  await page.waitForTimeout(400);
  console.log(tag, 'dblclick group edge widths ->', await widths(page, febKeys));
  // 開閉ボタン
  const mb = await (await page.$('button[aria-label="2027年3月 を閉じる"]')).boundingBox();
  await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
  await page.waitForTimeout(600);
  console.log(tag, 'toggle mar ->', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell--closed')].map((c) => c.dataset.ssgColGroup).join(',')));
  await shot(page, `16-${tag}-final`, { x: 0, y: 40, width: 1400, height: 300 });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
