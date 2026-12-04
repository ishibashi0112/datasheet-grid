const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5675/?presence=off');
  for (let i = 0; i < 40; i++) {
    const t = await page.evaluate(() => { window.__app.grid.goToNextChange(); return !!document.querySelector('.ssg-body-row--change-target'); });
    await page.waitForTimeout(150);
    const t2 = await page.evaluate(() => !!document.querySelector('.ssg-body-row--change-target'));
    if (t2) break;
  }
  const dom = await page.evaluate(() => {
    const rem = [...document.querySelectorAll('.ssg-body-row--removed')];
    const deco = document.querySelector('.ssg-range-decoration');
    return { rem: rem.map(r => r.outerHTML.slice(0, 2500)), target: document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key'), layers: [...document.querySelectorAll('[class*=range-decoration]')].map(e => e.className) };
  });
  console.log(JSON.stringify(dom, null, 1));
  await shot(page, 'removed-target');
  // 飾りの親
  await page.evaluate(() => window.__app.grid.scrollToRow ? window.__app.grid.scrollToRow(0) : null);
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(300);
  const d2 = await page.evaluate(() => { const d = document.querySelector('.ssg-range-decoration'); let p = d; const chain = []; while (p && chain.length < 6) { chain.push(p.className + ' ' + (p.getAttribute('data-pane')||'')); p = p.parentElement; } return { html: d?.outerHTML, chain }; });
  console.log(JSON.stringify(d2, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
