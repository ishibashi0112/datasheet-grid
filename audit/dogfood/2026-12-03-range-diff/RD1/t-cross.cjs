const { launch, checkDecorations, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 2, width: 1100 });
  await page.evaluate(() => { window.__app.setPresenceOn(false); window.__app.setMotion('off'); });
  await page.evaluate(() => window.__app.setExtra([
    { id: 'cross-right', rowKeys: ['S10-5100', 'S10-5110', 'S10-5120'], columnKeys: ['memo', 'status'], label: '右をまたぐ', color: '#0891b2', fill: true },
    { id: 'cross-left', rowKeys: ['S10-5130', 'S10-5140'], columnKeys: ['code', 'dept', 'account'], label: '左をまたぐ', color: '#65a30d' },
  ]));
  for (const x of [0, 400]) {
    await page.evaluate((x) => { document.querySelector('.ssg-scroll-container').scrollLeft = x; }, x);
    await sleep(500);
    const c = await checkDecorations(page, { ids: ['cross-right', 'cross-left'] });
    const f = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration^="cross"]')].map((e) => `${e.dataset.ssgRangeDecoration}/${e.parentElement.querySelector(':scope > .ssg-body-row')?.dataset.pane}: ${e.className.replace('ssg-range-decoration ', '')} ${Math.round(e.getBoundingClientRect().left)}-${Math.round(e.getBoundingClientRect().right)}${e.querySelector('.ssg-range-decoration-label') ? ' ★' : ''}`));
    console.log('scrollLeft', x, c.checkedCells, c.problems, '\n  ' + f.join('\n  '));
    await page.screenshot({ path: `shots/cross-${x}.png`, clip: { x: 0, y: 200, width: 1100, height: 220 } });
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
