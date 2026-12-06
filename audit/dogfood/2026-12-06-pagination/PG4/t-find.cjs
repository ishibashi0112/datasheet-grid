// 「この社員を探す」(行キー → selectCell → そのページへ)と読み上げ・行の番号
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';
const desc = () => {
  const el = document.activeElement;
  if (!el) return 'null';
  const label = el.getAttribute('aria-label') || '';
  return `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}${label ? ` [${label}]` : ''}`;
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const state = () =>
    page.evaluate(() => {
      const h = window.__pg4.main.current;
      const root = document.querySelector('.app > .grid-wrap .ssg-root');
      const shell = root.querySelector('.ssg-shell');
      const adId = shell?.getAttribute('aria-activedescendant');
      const adEl = adId ? document.getElementById(adId) : null;
      const adRow = adEl?.closest('[role="row"]');
      const rows = [...root.querySelectorAll('[role="row"][aria-rowindex]')];
      const idx = [...new Set(rows.map((r) => Number(r.getAttribute('aria-rowindex'))))].sort((a, b) => a - b);
      const rowNums = [...root.querySelectorAll('.ssg-row-header-cell')].map((c) => c.textContent.trim()).filter(Boolean);
      return {
        page: h.getPageInfo(),
        active: h.getActiveCell(),
        rowKeyAtActive: h.getActiveCell() ? h.getRowKey(h.getActiveCell().row) : null,
        activeDesc: adEl ? `${adEl.textContent} (row aria-rowindex=${adRow?.getAttribute('aria-rowindex')})` : null,
        ariaIdx: `${idx[0]}..${idx[idx.length - 1]} (${idx.length})`,
        rowNums: `${rowNums[0]}..${rowNums[rowNums.length - 1]}`,
        live: root.querySelector('.ssg-pager [aria-live]')?.textContent,
        status: document.querySelector('.status')?.textContent,
        url: location.search,
        scrollTop: root.querySelector('.ssg-scroll-container')?.scrollTop,
      };
    });

  // マウスを使わずに: 社員番号の欄へ Tab で行き、打って Enter
  await page.keyboard.press('Tab');
  await page.keyboard.type('e0123');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('find E0123:', JSON.stringify(await state(), null, 1));
  console.log('focus:', await page.evaluate(desc));
  await page.screenshot({ path: 'shots/05-find-e0123.png' });

  // そのまま矢印キーで動けるか
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  console.log('ArrowDown:', JSON.stringify((await state()).active), JSON.stringify((await state()).rowKeyAtActive));
  // ページの末尾から ↓
  await page.keyboard.press('Control+ArrowDown');
  await page.waitForTimeout(150);
  let s = await state();
  console.log('Ctrl+↓:', JSON.stringify(s.active), s.rowKeyAtActive, s.page.page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(150);
  s = await state();
  console.log('↓ at page end:', JSON.stringify(s.active), s.rowKeyAtActive, s.page.page);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(150);
  s = await state();
  console.log('PageDown at page end:', JSON.stringify(s.active), s.rowKeyAtActive, s.page.page);
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(150);
  s = await state();
  console.log('Ctrl+End:', JSON.stringify(s.active), s.rowKeyAtActive, s.page.page);
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(150);
  s = await state();
  console.log('Ctrl+Home:', JSON.stringify(s.active), s.rowKeyAtActive, s.page.page);

  // 別のページの社員を探す(ページを替えた直後、ページの中でスクロールしていた場合)
  await page.evaluate(() => {
    const root = document.querySelector('.app > .grid-wrap .ssg-root .ssg-scroll-container');
    root.scrollTop = 400;
  });
  await page.waitForTimeout(200);
  await page.locator('.finder input').fill('E0799');
  await page.locator('.finder input').press('Enter');
  await page.waitForTimeout(400);
  console.log('find E0799:', JSON.stringify(await state(), null, 1));
  await page.screenshot({ path: 'shots/06-find-e0799.png' });

  // URL を開き直してページが戻るか
  const url = page.url();
  console.log('url', url);
  await page.goto(url);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  console.log('reloaded:', JSON.stringify(await state(), null, 1));
  console.log('pageLog', JSON.stringify(await page.evaluate(() => window.__pg4.pageLog.map((p) => `${p.grid}:${p.info.page}`))));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
