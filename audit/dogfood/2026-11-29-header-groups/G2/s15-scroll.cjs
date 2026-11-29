const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const scroller = await page.evaluate(() => { const el = [...document.querySelectorAll('.ssg-root *')].find((e) => { const s = getComputedStyle(e); return (s.overflowX === 'auto' || s.overflowX === 'scroll') && e.scrollWidth > e.clientWidth; }); return el ? el.className : null; });
  console.log('scroller', scroller);
  // wheel horizontally over body
  await page.mouse.move(800, 450);
  for (const dx of [300, 300, 300]) { await page.mouse.wheel(dx, 0); await page.waitForTimeout(200); }
  await shot('15-hscroll-900');
  const pos = () => page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const l = e.querySelector('.ssg-col-group-label'); const r = e.getBoundingClientRect(); const lr = l?.getBoundingClientRect(); return `${e.dataset.ssgColGroup} cell=${Math.round(r.x)}..${Math.round(r.right)} label=${lr ? Math.round(lr.x) + '..' + Math.round(lr.right) : '-'}`; }).join('\n'));
  console.log(await pos());
  await page.mouse.wheel(250, 0); await page.waitForTimeout(250);
  await shot('15-hscroll-1150');
  console.log('---\n' + await pos());
  // vertical scroll: label row sticky
  await page.mouse.wheel(0, 700); await page.waitForTimeout(300);
  await shot('15-vscroll-sticky');
  console.log('sticky label rows:', await page.evaluate(() => [...document.querySelectorAll('.ssg-label-row')].map((e) => { const r = e.getBoundingClientRect(); return `${e.textContent.trim().slice(0, 25)} y=${Math.round(r.y)} h=${Math.round(r.height)} cls=${e.className}`; }).slice(0, 6).join('\n')));
  console.log('header bottom', await page.evaluate(() => Math.round(document.querySelector('.ssg-header-row').getBoundingClientRect().bottom)));
  // scroll to end
  await page.mouse.wheel(3000, 0); await page.waitForTimeout(300);
  await shot('15-hscroll-end');
  console.log('---end\n' + await pos());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
