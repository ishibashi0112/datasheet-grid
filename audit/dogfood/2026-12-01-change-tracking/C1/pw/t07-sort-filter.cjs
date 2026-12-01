const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const body = await page.locator('.ssg-root').boundingBox();
  const wheel = async (dy, dx = 0) => { await page.mouse.move(body.x + 600, body.y + 300); await page.mouse.wheel(dx, dy); await page.waitForTimeout(250); };
  await L.typeInto(page, 'P-00001', 'price', '99999');
  await L.typeInto(page, 'P-00003', 'stock', '5');
  // 下へスクロールして直す
  await wheel(36 * 100);
  let keys = await L.visibleRowKeys(page);
  log('visible after wheel', keys.slice(0, 3));
  const k1 = keys[6];
  await L.typeInto(page, k1, 'price', '1');
  await L.checkMarks(page, 'after scroll edit');
  // 一番下へ(Ctrl+End)して直す
  await page.keyboard.press('Control+End'); await page.waitForTimeout(400);
  log('active after ctrl+end', await page.evaluate(() => window.__grid.current.getActiveCell()));
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('最終行のメモ'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await L.checkMarks(page, 'after Ctrl+End edit');
  await page.keyboard.press('Control+Home'); await page.waitForTimeout(400);
  await L.checkMarks(page, 'after Ctrl+Home');
  // 並べ替え: 単価の列見出しを右クリック → 列メニュー
  const hdr = page.locator('.ssg-header-cell', { hasText: '単価' }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2, { button: 'right' }); await page.waitForTimeout(300);
  const items = await page.locator('.ssg-menu-panel [role=menuitem], .ssg-menu-panel [role=menuitemradio]').allInnerTexts();
  log('column menu', items);
  await page.locator('.ssg-menu-panel [role=menuitem], .ssg-menu-panel [role=menuitemradio]', { hasText: '降順' }).first().click(); await page.waitForTimeout(500);
  keys = await page.$$eval('.ssg-body-row[data-pane=left][data-row-key]', (els) => els.map((e) => e.getAttribute('data-row-key')));
  log('sorted top', keys.slice(0, 3));
  await L.checkMarks(page, 'sorted desc by price');
  // 並べ替えたまま単価を直す → 行が動く
  await L.typeInto(page, 'P-00001', 'price', '5');
  await page.waitForTimeout(400);
  await L.checkMarks(page, 'sorted, edited sort key');
  log('active cell', await page.evaluate(() => window.__grid.current.getActiveCell()));
  // 全体フィルター
  const gf = page.locator('.ssg-root input[type="text"], .ssg-root input[type="search"]').first();
  await gf.click(); await page.keyboard.type('切削油'); await page.waitForTimeout(800);
  keys = await page.$$eval('.ssg-body-row[data-pane=left][data-row-key]', (els) => els.map((e) => e.getAttribute('data-row-key')));
  log('global filter rows rendered', keys.length, 'P-00003 visible', keys.includes('P-00003'));
  await L.checkMarks(page, 'global filter 切削油');
  log('bar', await page.locator('.ssg-bar--bottom').innerText().catch(() => ''));
  await L.shot(page, '07-global-filter');
  await gf.fill(''); await page.waitForTimeout(600);
  // 列フィルター(applyState)
  await page.evaluate(() => window.__grid.current.applyState({ filters: { globalText: '', columnFilters: { category: { kind: 'select', value: 'tool' } } } }));
  await page.waitForTimeout(600);
  log('filter state', JSON.stringify(await page.evaluate(() => window.__grid.current.getState().filters)));
  await L.checkMarks(page, 'column filter 工具');
  log('changes rowCount (incl hidden)', (await L.changes(page)).rowCount);
  await L.shot(page, '07-col-filter');
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
