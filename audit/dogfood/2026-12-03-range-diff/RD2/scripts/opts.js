// changedOnly / showRemoved / 並べ替え / 絞り込みと削除の行・枠の位置
const { open, barText, shot } = require('./common');
const decoCheck = require('./deco-check');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await fetch(require('./common').BASE + '/api/inventory', { method: 'DELETE' });
  const { browser, page, logs } = await open('/');
  const chips = () => page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].slice(0, 2).map((e) => e.textContent).join(' | '));
  const viewRows = () => page.evaluate(() => {
    const ks = new Set(); let removed = 0;
    for (const r of document.querySelectorAll('[data-pane="left"][data-row-key]')) { ks.add(r.getAttribute('data-row-key')); if (r.classList.contains('ssg-body-row--removed')) removed++; }
    return { inDom: ks.size, removedInDom: removed };
  });
  console.log('deco initial', JSON.stringify(await decoCheck(page)));
  await page.click('[data-testid=changedOnly]');
  await sleep(600);
  console.log('changedOnly:', await chips(), '|', await barText(page), JSON.stringify(await viewRows()));
  await shot(page, 'opt-changedOnly');
  console.log('deco changedOnly', JSON.stringify(await decoCheck(page)));
  await page.click('[data-testid=showRemoved]');
  await sleep(600);
  console.log('changedOnly, no removed:', await chips(), '|', await barText(page), JSON.stringify(await viewRows()));
  await page.click('[data-testid=showRemoved]');
  await page.click('[data-testid=changedOnly]');
  await sleep(600);
  // 並べ替え: Qty の列メニューから降順
  await page.hover('[role=columnheader][data-ssg-col-key="qty"]');
  await page.click('button[aria-label="Column menu for Qty"]');
  await sleep(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
  console.log('column menu items:', JSON.stringify(items));
  await page.getByRole('menuitemradio', { name: /desc/i }).first().click().catch(async () => { await page.getByRole('menuitem', { name: /desc/i }).first().click(); });
  await sleep(800);
  const order = await page.evaluate(() => [...document.querySelectorAll('[data-pane="left"][data-row-key]')].sort((a, b) => Number(a.dataset.rowIndex) - Number(b.dataset.rowIndex)).slice(0, 14).map((r) => {
    const key = r.dataset.rowKey; const removed = r.classList.contains('ssg-body-row--removed');
    const row = (removed ? window.__rd2.baseline() : window.__rd2.rows()).find((x) => x.sku === key);
    return `${key}${removed ? '(rm)' : ''}:${row?.qty}`;
  }));
  console.log('sorted desc first rows:', order.join(' '));
  console.log('deco after sort', JSON.stringify(await decoCheck(page)));
  await shot(page, 'opt-sorted');
  // 降順で削除の行の場所: 全部見る(仮想化なので API で並びを読む手段が無い → スクロールして集める)
  // 絞り込み: 全体の検索で Nagoya
  await page.fill('input[placeholder="Filter all columns"]', 'Nagoya');
  await sleep(900);
  console.log('filter Nagoya:', await chips(), '|', await barText(page), JSON.stringify(await viewRows()));
  const removedVisible = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--removed[data-pane="left"]')].map((r) => r.dataset.rowKey));
  const expectedRemovedNagoya = await page.evaluate(() => { const keys = new Set(window.__rd2.rows().map((r) => r.sku)); return window.__rd2.baseline().filter((r) => !keys.has(r.sku) && r.warehouse === 'Nagoya').map((r) => r.sku); });
  console.log('removed rows in DOM:', removedVisible.join(','), ' expected (Nagoya removed):', expectedRemovedNagoya.join(','));
  console.log('deco after filter', JSON.stringify(await decoCheck(page)));
  await shot(page, 'opt-filtered');
  await page.fill('input[placeholder="Filter all columns"]', '');
  await sleep(600);
  // 横スクロール後の枠
  await page.mouse.move(700, 450);
  await page.mouse.wheel(400, 0);
  await sleep(500);
  console.log('deco after hscroll', JSON.stringify(await decoCheck(page)));
  await page.mouse.wheel(0, 3000);
  await sleep(500);
  console.log('deco after vscroll', JSON.stringify(await decoCheck(page)));
  await shot(page, 'opt-scrolled');
  console.log(logs.join('\n'));
  await browser.close();
})();
