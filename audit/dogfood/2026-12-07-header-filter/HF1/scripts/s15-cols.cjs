const L = require('./lib.cjs');
const align = (page) => page.evaluate(() => {
  const res = [];
  for (const h of document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]:not(.ssg-header-filter-cell)')) {
    const k = h.getAttribute('data-ssg-col-key');
    const f = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`);
    const a = h.getBoundingClientRect();
    if (!f) { res.push(`${k}:NOFILTER`); continue; }
    const b = f.getBoundingClientRect();
    const v = f.querySelector('input')?.value ?? f.querySelector('.ssg-header-filter-summary')?.textContent ?? '';
    const ok = Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1;
    res.push(`${k}${ok ? '' : `!!(${a.left.toFixed(0)},${a.width.toFixed(0)} vs ${b.left.toFixed(0)},${b.width.toFixed(0)})`}[${h.closest('[data-pane]')?.getAttribute('data-pane')?.[0]}]=${JSON.stringify(v)}`);
  }
  return res.join(' ');
});
async function colMenu(page, key) {
  const h = page.locator(`.ssg-header-cell[data-ssg-col-key="${key}"]:not(.ssg-header-filter-cell)`);
  await h.hover();
  await h.locator('button.ssg-icon-btn').click();
  await page.waitForTimeout(300);
  return page.locator('[role="menu"]');
}
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'price').click();
  await page.keyboard.type('1000..5000');
  await page.keyboard.press('Enter');
  await L.input(page, 'name').click();
  await page.keyboard.type('ボルト');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  const baseCount = (await L.counts(page)).shown;
  console.log('base', await align(page), baseCount);
  // 1. 在庫を単価の前へドラッグ
  const grip = page.locator('.ssg-header-cell[data-ssg-col-key="stock"]:not(.ssg-header-filter-cell) .ssg-header-grip');
  await page.locator('.ssg-header-cell[data-ssg-col-key="stock"]:not(.ssg-header-filter-cell)').hover();
  const gb = await grip.boundingBox();
  const pb = await page.locator('.ssg-header-cell[data-ssg-col-key="price"]:not(.ssg-header-filter-cell)').boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(gb.x + (pb.x + 10 - gb.x) * i / 10, gb.y + 5); await page.waitForTimeout(30); }
  await page.mouse.up();
  await page.waitForTimeout(500);
  console.log('after reorder', await align(page), (await L.counts(page)).shown);
  await page.screenshot({ path: '../shots/15a-reorder.png', clip: { x: 0, y: 160, width: 1440, height: 200 } });
  // 2. 区分を隠す
  let menu = await colMenu(page, 'category');
  console.log('menu items:', await menu.evaluate((m) => [...m.querySelectorAll('[role^="menuitem"]')].map((e) => e.textContent.trim()).join(' / ')));
  const hide = menu.getByRole('menuitem', { name: /隠す|非表示/ });
  if (await hide.count()) { await hide.first().click(); await page.waitForTimeout(900); }
  else await page.keyboard.press('Escape');
  console.log('after hide category', await align(page));
  // 3. 単価を左に固定
  menu = await colMenu(page, 'price');
  const pin = menu.getByRole('menuitem', { name: /固定/ });
  console.log('pin items', await pin.count());
  await pin.first().click();
  await page.waitForTimeout(300);
  console.log('submenu:', await page.evaluate(() => [...document.querySelectorAll('[role="menu"]')].map((m) => [...m.querySelectorAll('[role^="menuitem"]')].map((e) => e.textContent.trim()).join(' / ')).join(' || ')));
  const left = page.getByRole('menuitemradio', { name: /左/ });
  if (await left.count()) { await left.first().click(); await page.waitForTimeout(900); }
  console.log('after pin price left', await align(page), (await L.counts(page)).shown);
  // 4. 品名の幅を広げる
  const nameH = page.locator('.ssg-header-cell[data-ssg-col-key="name"]:not(.ssg-header-filter-cell)');
  const nb = await nameH.boundingBox();
  await page.mouse.move(nb.x + nb.width - 2, nb.y + nb.height / 2);
  await page.mouse.down();
  await page.mouse.move(nb.x + nb.width + 80, nb.y + nb.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  console.log('after resize name', await align(page));
  await page.screenshot({ path: '../shots/15b-cols.png', clip: { x: 0, y: 160, width: 1440, height: 200 } });
  console.log('filters', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown, 'base', baseCount);
  console.log('state.columns', JSON.stringify(await page.evaluate(() => window.__grid.getState().columns)));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
