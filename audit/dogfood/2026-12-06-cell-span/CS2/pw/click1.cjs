const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const st = async (label) => {
    const r = await page.evaluate(() => {
      const g = window.__grid;
      const sel = g.getSelection();
      const ac = g.getActiveCell();
      const activeEl = document.querySelector('.ssg-active-cell, [class*="active-cell"]');
      return { ac, sel: JSON.stringify(sel).slice(0, 300), bar: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent?.slice(0, 160) };
    });
    console.log(label, JSON.stringify(r));
  };
  const hit = async (x, y) => page.evaluate(([x, y]) => {
    const el = document.elementFromPoint(x, y);
    const cell = el?.closest('[role="gridcell"]');
    return { tag: el?.className?.toString().slice(0, 60), col: cell?.getAttribute('data-ssg-col-key'), row: cell?.closest('[data-row-key]')?.getAttribute('data-row-key'), rs: cell?.getAttribute('aria-rowspan'), cs: cell?.getAttribute('aria-colspan') };
  }, [x, y]);
  // Team の結合(Sales East, 1〜9 行目): 上・真ん中・下の端
  for (const [x, y, label] of [[100, 180, 'team top'], [100, 330, 'team middle'], [100, 483, 'team bottom edge'], [100, 470, 'team row9'], [62, 400, 'team left edge'], [163, 300, 'team right edge']]) {
    console.log('hit', label, JSON.stringify(await hit(x, y)));
    await page.mouse.click(x, y);
    await page.waitForTimeout(150);
    await st('  after click');
  }
  // 横の結合 Trip Sapporo (row7 thu..sun): 左・真ん中・右の端
  for (const [x, y, label] of [[600, 396, 'trip left'], [800, 396, 'trip middle (fri)'], [990, 396, 'trip right edge (sun)'], [930, 380, 'trip top edge']]) {
    console.log('hit', label, JSON.stringify(await hit(x, y)));
    await page.mouse.click(x, y);
    await page.waitForTimeout(150);
    await st('  after click');
  }
  await page.screenshot({ path: 'shots/03-click-trip.png' });
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
