const { open, waitLoaded, pageInfo, cellBox, SHOTS } = require('./lib.cjs');
const S = (page) => page.evaluate(() => ({ url: location.search, pc: window.__pg1.log.pageChanges.map((p) => `${p.page}/${p.pageSize}/${p.rowCount}`), rc: window.__pg1.log.rowsChanges.map((r) => r.changedIds.length), loading: document.querySelector('.ssg-root').className.includes('loading'), editor: !!document.querySelector('.ssg-body-cell input, .ssg-root textarea, [class*="cell-editor"]'), active: document.activeElement?.className?.slice(0, 40), sort: JSON.stringify(window.__pg1.grid.current.getState().sort) }));
const hdrPos = (page, title) => page.evaluate((t) => { const h = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.includes(t)); const r = h.querySelector('.ssg-header-label').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, title);
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/');
  await waitLoaded(page);
  // 0) 読み込み外で Shift+クリックの並べ替え
  let h = await hdrPos(page, '数量');
  await page.keyboard.down('Shift'); await page.mouse.click(h.x, h.y); await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log('0) sort normal', JSON.stringify(await S(page)), JSON.stringify(await pageInfo(page)));
  await page.keyboard.down('Shift'); await page.mouse.click(h.x, h.y); await page.mouse.click(h.x, h.y); await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log('0b) sort cleared', JSON.stringify(await S(page)));
  await page.click('.ssg-pager--bar button[aria-label="ページ 3"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__pg1.testKnobs.fetchDelay = 6000; });
  await page.getByRole('button', { name: '再読み込み' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + '04-reloading.png' });
  console.log('reloading', JSON.stringify(await S(page)));
  // a) 編集
  const b = await cellBox(page, 'JO-00105', 'customer');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.type('テスト');
  await page.waitForTimeout(100);
  console.log('a) typed', JSON.stringify(await S(page)));
  await page.keyboard.press('Enter');
  await page.mouse.dblclick(b.x, b.y);
  await page.waitForTimeout(100);
  console.log('a2) dblclick', JSON.stringify(await S(page)));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(100);
  console.log('a3) Delete', JSON.stringify(await S(page)));
  // コピー → 貼り付け
  await page.keyboard.press('Control+c');
  const b2 = await cellBox(page, 'JO-00106', 'customer');
  await page.mouse.click(b2.x, b2.y);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  console.log('a4) paste', JSON.stringify(await S(page)), await page.evaluate(() => navigator.clipboard.readText()));
  // b) ページを替える
  await page.click('.ssg-pager--bar .ssg-pager-button--next');
  await page.waitForTimeout(200);
  console.log('b) next during loading', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  // c) 並べ替え
  h = await hdrPos(page, '数量');
  await page.keyboard.down('Shift'); await page.mouse.click(h.x, h.y); await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log('c) sort during loading', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  // e) 列フィルター: グローバルフィルターに文字
  await page.getByPlaceholder('グローバルフィルター').fill('山田');
  await page.waitForTimeout(600);
  console.log('e) global filter during loading', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  await page.screenshot({ path: SHOTS + '04b-reloading-after-ops.png' });
  await waitLoaded(page);
  await page.waitForTimeout(300);
  console.log('after reload', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
