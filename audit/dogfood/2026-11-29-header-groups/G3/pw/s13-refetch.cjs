const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 700 } });
  const lastQuery = () => page.evaluate(() => { const g = window.__server.serverLog.filter((e) => e.kind === 'getRows'); return JSON.stringify(g[g.length - 1].detail); });
  const refetchInfo = () => page.evaluate(() => {
    const bar = document.querySelector('.ssg-refetch-bar');
    const veil = document.querySelector('.ssg-refetch-veil');
    const grid = document.querySelector('[role="grid"]');
    const hdrRows = [...document.querySelectorAll('.ssg-header-row')].map((r) => { const b = r.getBoundingClientRect(); return `${r.getAttribute('data-pane')}:${Math.round(b.y)}+${Math.round(b.height)}`; });
    const groupCells = [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => { const b = c.getBoundingClientRect(); return `${c.getAttribute('data-ssg-col-group')}:y${Math.round(b.y)}`; });
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const skeleton = document.querySelectorAll('[role="row"][aria-busy="true"]').length;
    return { refetching: document.querySelector('.ssg-root')?.classList.contains('ssg-root--refetching'), ariaBusy: grid?.getAttribute('aria-busy'), bar: r(bar), veil: r(veil), skeletonRows: skeleton, hdrRows, groupCells };
  });
  await page.evaluate(() => window.__server.setReadDelay(1500));
  await page.selectOption('[data-testid="refetch"]', 'keep');
  await page.waitForTimeout(300);
  // ソート(列メニュー)
  await L.openColumnMenu(page, 'amount');
  await page.click('[role="menu"] [role^="menuitem"]:has-text("降順で並び替え")');
  await page.waitForTimeout(600);
  console.log('keep ソート中:', JSON.stringify(await refetchInfo()));
  await L.shot(page, '13-keep-sort');
  await page.waitForTimeout(1800);
  console.log('keep ソート後:', JSON.stringify(await refetchInfo()));
  console.log('  query:', await lastQuery());
  // 再読み込み
  await page.click('[data-testid="refresh"]');
  await page.waitForTimeout(400);
  console.log('keep 再読み込み中:', JSON.stringify(await refetchInfo()));
  await L.shot(page, '13-keep-refresh');
  await page.waitForTimeout(1800);
  // 配送を閉じた状態で keep
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.click('[data-testid="refresh"]');
  await page.waitForTimeout(400);
  await L.shot(page, '13-keep-refresh-closed');
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  // 左固定の列があるときの帯(担当者を左に)
  await L.pinVia(page, 'contact', '左に固定');
  await page.click('[data-testid="refresh"]');
  await page.waitForTimeout(400);
  console.log('keep 再読み込み中(担当者を左に固定):', JSON.stringify(await refetchInfo()));
  await L.shot(page, '13-keep-refresh-pinned');
  await page.waitForTimeout(1800);
  // skeleton
  await page.selectOption('[data-testid="refetch"]', 'skeleton');
  await page.waitForTimeout(300);
  await L.openColumnMenu(page, 'amount');
  await page.click('[role="menu"] [role^="menuitem"]:has-text("昇順で並び替え")');
  await page.waitForTimeout(600);
  console.log('skeleton ソート中:', JSON.stringify(await refetchInfo()));
  await L.shot(page, '13-skeleton-sort');
  await page.waitForTimeout(1800);
  console.log('  query:', await lastQuery());
  // 列フィルター(状態 set)
  await L.openColumnMenu(page, 'status');
  await page.click('[role="menu"] [role^="menuitem"]:has-text("フィルター…")');
  await page.waitForTimeout(800);
  await L.shot(page, '13-filter-popover');
  const pop = await page.evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"], .ssg-popover')].pop(); return d ? d.innerText.slice(0, 500) : null; });
  console.log('popover:', pop);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
