// transform: scale(0.8) の箱の中でグループの掴み手を引く(ゴーストと縦線の位置)
const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ url: 'http://127.0.0.1:5605/?scale=0.8', init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 650));
  await page.waitForTimeout(400);
  const order = () => page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((c) => c.dataset.ssgColKey).filter((k) => /^w|Total$/.test(k)).join(' '));
  const mar = await box(page, '.ssg-col-group-cell[data-ssg-col-group="mar"]');
  await page.mouse.move(mar.x + 50, mar.y + mar.height / 2);
  await page.waitForTimeout(300);
  const grip = await page.evaluate(() => { const r = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="mar"] .ssg-col-group-grip').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const feb = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
  const to = { x: feb.x + 10, y: grip.y + 20 };
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(grip.x + ((to.x - grip.x) * i) / 12, grip.y + ((to.y - grip.y) * i) / 12); await page.waitForTimeout(40); }
  await page.waitForTimeout(200);
  const ind = await page.evaluate(() => { const e = document.querySelector('.ssg-col-drop-indicator, [class*="drop-indicator"]'); const g = document.querySelector('[class*="ghost"]'); return { ind: e && (() => { const r = e.getBoundingClientRect(); return `${e.className} x=${r.x.toFixed(1)} y=${r.y.toFixed(1)} h=${r.height.toFixed(1)}`; })(), ghost: g && (() => { const r = g.getBoundingClientRect(); return `${g.className} x=${r.x.toFixed(1)} y=${r.y.toFixed(1)} w=${r.width.toFixed(1)}`; })() }; });
  console.log('pointer', to, 'feb.x', feb.x, ind);
  await shot(page, '23-scaled-group-drag-mid', { x: 0, y: 0, width: 1400, height: 300 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  console.log('order after:', await order());
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
