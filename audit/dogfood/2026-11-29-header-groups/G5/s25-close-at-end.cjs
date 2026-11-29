// 右端までスクロールした状態で外のグループを閉じる → 段と列の見出しと本体の位置がそろうか
const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); s.scrollLeft = s.scrollWidth; });
  await page.waitForTimeout(400);
  const check = (label) => page.evaluate((label) => {
    const s = document.querySelector('.ssg-scroll-container');
    const out = [`${label}: scrollLeft=${s.scrollLeft} scrollWidth=${s.scrollWidth} clientWidth=${s.clientWidth}`];
    for (const k of ['marTotal', 'febTotal', 'janTotal', 'actHours']) {
      const h = document.querySelector(`.ssg-header-row [data-ssg-col-key="${k}"]`);
      const b = document.querySelector(`.ssg-body-row[aria-rowindex="6"] [data-ssg-col-key="${k}"]`);
      if (h && b) out.push(`  ${k}: header x=${h.getBoundingClientRect().left.toFixed(1)} body x=${b.getBoundingClientRect().left.toFixed(1)}`);
    }
    for (const g of ['weekly', 'mar', 'feb', 'jan']) {
      const c = document.querySelector(`.ssg-col-group-cell[data-ssg-col-group="${g}"]`);
      if (c) out.push(`  group ${g}: x=${c.getBoundingClientRect().left.toFixed(1)} w=${c.getBoundingClientRect().width.toFixed(1)}`);
    }
    return out.join('\n');
  }, label);
  console.log(await check('at right end'));
  await page.click('text=週別を開閉');
  await page.waitForTimeout(800);
  console.log(await check('after closing weekly'));
  await shot(page, '25-closed-at-end', { x: 0, y: 40, width: 1400, height: 300 });
  await page.click('text=週別を開閉');
  await page.waitForTimeout(800);
  console.log(await check('after reopening weekly'));
  await shot(page, '25-reopened', { x: 0, y: 40, width: 1400, height: 300 });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
