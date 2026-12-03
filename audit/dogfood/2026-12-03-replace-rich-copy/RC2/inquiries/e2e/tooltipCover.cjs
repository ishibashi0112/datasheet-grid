const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('/', { dsf: 2 });
  await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('Kyoto');
  await L.waitCount(page);
  await page.fill(L.F.repl, 'Kyoto City');
  await (await L.btn(page, 'Replace')).click();
  await page.waitForTimeout(900);
  const r = await page.evaluate(() => {
    const tip = [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].find((e) => e.textContent.includes('Replace this'));
    const cnt = document.querySelector('.ssg-find-bar-count').getBoundingClientRect();
    const inp = document.querySelector('.ssg-find-bar input').getBoundingClientRect();
    if (!tip) return 'no tooltip';
    const t = tip.getBoundingClientRect();
    const ov = (a) => Math.max(0, Math.min(a.right, t.right) - Math.max(a.left, t.left)) * Math.max(0, Math.min(a.bottom, t.bottom) - Math.max(a.top, t.top)) / (a.width * a.height);
    return { countCovered: Math.round(ov(cnt) * 100) + '%', queryCovered: Math.round(ov(inp) * 100) + '%' };
  });
  console.log(r);
  await L.shot(page, 'tooltip-cover.png', { clip: { x: 980, y: 170, width: 410, height: 120 } });
  await browser.close();
})();
