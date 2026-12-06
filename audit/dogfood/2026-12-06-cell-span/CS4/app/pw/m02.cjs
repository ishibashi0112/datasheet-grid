const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 800, height: 400 } })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  await page.goto('http://localhost:5764/min.html?s=colspan');
  await page.waitForTimeout(800);
  const cells = () => page.evaluate(() => [...document.querySelectorAll('[data-row-key="2"] .ssg-body-cell')].map((el) => `${el.getAttribute('data-ssg-col-key')}${el.getAttribute('aria-colspan') ? 'x' + el.getAttribute('aria-colspan') : ''}=${el.textContent}`));
  console.log('before', await cells());
  // B 列を列メニューから「左に固定」以外で隠す手段: 列の表示 → B のチェックを外す
  const h = await page.evaluate(() => { const el = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.trim().startsWith('B')); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, h: r.height }; });
  await page.mouse.click(h.x + 10, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(800);
  await page.locator('[role="dialog"] label', { hasText: /^B$/ }).first().click().catch(async () => {
    const boxes = page.locator('[role="dialog"] [role="checkbox"], [role="dialog"] input[type=checkbox]');
    console.log('checkbox count', await boxes.count());
  });
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('after hiding B', await cells(), await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map((e) => e.textContent.trim().replace('⋮', ''))));
  console.log('export', JSON.stringify(await page.evaluate(() => { const d = window.__min.grid().getExportData({ includeCellSpans: true }); return { cols: d.columns.map((c) => c.key), row2: d.rows[1].map((c) => c.text), spans: d.cellSpans }; })));
  await page.screenshot({ path: __dirname + '/shots/m02_colspan.png' });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
