const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5626/?n=2000');
  await page.waitForSelector('.ssg-body-cell');
  // click cell row 2 qty
  const cell = page.locator('[data-row-key="1000001"] [data-ssg-col-key="qty"]').first();
  await cell.click();
  await page.keyboard.type('55');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => {
    const c = document.querySelector('[data-row-key="1000001"] [data-ssg-col-key="qty"]');
    const row = c.closest('[data-row-key]');
    const rh = document.querySelectorAll('[data-row-key="1000001"]');
    return { cell: c.outerHTML.slice(0, 1500), rowAttrs: [...rh].map(e => e.className + ' | ' + e.tagName + ' | ' + [...e.attributes].map(a=>a.name+'='+a.value).join(' ')), rowHeader: document.querySelector('.ssg-row-header-cell--unsaved')?.outerHTML.slice(0,800), chip: document.querySelector('.ssg-bar-chip--unsaved')?.outerHTML, changes: JSON.stringify(window.__c6.grid.getChanges().rows.map(r=>({k:r.rowKey,c:r.columnKeys,o:r.original.qty,n:r.row.qty}))) };
  });
  console.log(JSON.stringify(html, null, 1));
  await page.screenshot({ path: 'shots/dom-edit.png', clip: { x: 0, y: 140, width: 1200, height: 200 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
