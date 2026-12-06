const { open, waitLoaded, visibleCell, SHOTS } = require('./lib.cjs');
const last = (page) => page.evaluate(() => { const l = window.__pg1.log.rowsChanges; return l.length ? l[l.length - 1].changedIds : null; });
const R = (page, ids) => page.evaluate((ids) => ids.map((id) => { const r = window.__pg1.getRows().find((x) => x.id === id); return `${id}:${r.customer}/${r.staff}`; }), ids);
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=3&size=50');
  await waitLoaded(page);
  console.log('before', JSON.stringify(await R(page, ['JO-00103', 'JO-00104', 'JO-00203', 'JO-00204', 'JO-00003', 'JO-00004'])));
  // 1) コピー(3 ページ目)→ 5 ページ目で貼る
  let a = await visibleCell(page, 'JO-00103', 'customer'); let b = await visibleCell(page, 'JO-00104', 'staff');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
  await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
  await page.click('.ssg-pager--bar button[aria-label="ページ 5"]'); await page.waitForTimeout(300);
  a = await visibleCell(page, 'JO-00203', 'customer');
  await page.mouse.click(a.x, a.y);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('1) copy p3 → paste p5', JSON.stringify(await last(page)), JSON.stringify(await R(page, ['JO-00103', 'JO-00104', 'JO-00203', 'JO-00204'])));
  // 2) 切り取り(5 ページ目 JO-00210..211 担当)→ 1 ページ目で貼る
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('   undo paste', JSON.stringify(await R(page, ['JO-00203', 'JO-00204'])));
  a = await visibleCell(page, 'JO-00210', 'staff'); b = await visibleCell(page, 'JO-00211', 'staff');
  const before2 = await R(page, ['JO-00210', 'JO-00211', 'JO-00010', 'JO-00011', 'JO-00003', 'JO-00004']);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
  await page.keyboard.press('Control+x'); await page.waitForTimeout(100);
  await page.click('.ssg-pager--bar button[aria-label="ページ 1"]'); await page.waitForTimeout(300);
  a = await visibleCell(page, 'JO-00003', 'staff');
  await page.mouse.click(a.x, a.y);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('2) cut p5 → paste p1 changed', JSON.stringify(await last(page)));
  console.log('   before', JSON.stringify(before2));
  console.log('   after ', JSON.stringify(await R(page, ['JO-00210', 'JO-00211', 'JO-00010', 'JO-00011', 'JO-00003', 'JO-00004'])));
  console.log('   page', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo().page)));
  await page.screenshot({ path: SHOTS + '22-cut-paste-cross-page.png' });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
