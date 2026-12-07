// 列の幅の変更・列の固定で欄が付いてくるか
const { open, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const geo = (k) => page.evaluate((k) => { const h = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="${k}"]`)].find((e) => !e.classList.contains('ssg-header-filter-cell')); const f = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); const hr = h.getBoundingClientRect(), fr = f.getBoundingClientRect(); return { h: [Math.round(hr.left), Math.round(hr.width)], f: [Math.round(fr.left), Math.round(fr.width)], pane: f.closest('[data-pane]')?.getAttribute('data-pane') ?? f.closest('[class*="pane"]')?.className.split(' ')[0], val: f.querySelector('input')?.value }; }, k);
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤');
  await page.keyboard.press('Enter');
  out.push('前: ' + JSON.stringify(await geo('staff')));
  // 右端の境を引いて +80px
  const h = page.locator('.ssg-header-cell[data-ssg-col-key="staff"]:not(.ssg-header-filter-cell)').first();
  const hb = await h.boundingBox();
  await page.mouse.move(hb.x + hb.width - 2, hb.y + hb.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(hb.x + hb.width - 2 + i * 10, hb.y + hb.height / 2); await page.waitForTimeout(20); }
  await page.mouse.up();
  await page.waitForTimeout(300);
  out.push('幅 +80: ' + JSON.stringify(await geo('staff')) + ' 隣=' + JSON.stringify(await geo('category')));
  // 列メニューで左に固定
  await page.evaluate(() => window.__grid.applyState({ columns: window.__grid.getState().columns.map((c) => c.key === 'staff' ? { ...c, pinned: 'left' } : c) }));
  await page.waitForTimeout(400);
  out.push('左に固定(applyState): ' + JSON.stringify(await geo('staff')) + ' state.cols=' + JSON.stringify((await page.evaluate(() => window.__grid.getState().columns.filter((c) => c.pinned).map((c) => c.key + ':' + c.pinned)))));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t22-pinned.png', clip: { x: 0, y: 130, width: 900, height: 140 } });
  // 固定した欄に打つ
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' 彩');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('固定した欄に打つ: f=' + JSON.stringify(await page.evaluate(() => window.__grid.getState().filters.columnFilters)) + ' shown=' + await page.evaluate(() => window.__grid.getRowCounts().shown));
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
