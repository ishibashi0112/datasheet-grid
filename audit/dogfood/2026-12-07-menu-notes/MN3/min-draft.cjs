const { chromium } = require('playwright');
async function run(ver, menu, variant) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const logs = [];
  page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(`http://localhost:5783/min-${ver}/dist/index.html?menu=${menu}`);
  await page.waitForSelector('[role=row][data-row-key] [role=gridcell]');
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__min.grid().focusNewRow());
  await page.waitForTimeout(200);
  await page.keyboard.type('draft');
  await page.waitForTimeout(200);
  if (variant === 'tab') { await page.keyboard.press('Tab'); await page.waitForTimeout(200); }
  const st = () => page.evaluate(() => ({ n: window.__min.rows().length, last: window.__min.rows().slice(-1)[0], entry: document.querySelector('.ssg-body-row--new[data-pane=center]')?.textContent, rh: document.querySelector('.ssg-body-row--new .ssg-row-header-cell, .ssg-row-header-cell--new')?.textContent }));
  const s0 = await st();
  // 別の行(R20)を右クリック
  const b = await page.evaluate(() => { const c = document.querySelector('[role=row][data-row-key="R20"] [data-ssg-col-key="name"]'); return c.getBoundingClientRect().toJSON(); });
  await page.mouse.click(b.x + 30, b.y + 10, { button: 'right' });
  await page.waitForTimeout(400);
  const menuShown = await page.evaluate(() => !!document.querySelector('[role=menu]'));
  const s1 = await st();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const s2 = await st();
  console.log(`[${ver} menu=${menu} ${variant}] typed: ${JSON.stringify(s0)}\n   after right-click (menu=${menuShown}): ${JSON.stringify(s1)}\n   after Esc: ${JSON.stringify(s2)}`);
  if (logs.length) console.log('   logs:', logs.join(' | '));
  await browser.close();
}
(async () => {
  for (const ver of ['old', 'new']) for (const menu of ['none', 'true', 'standard']) for (const v of ['editing', 'tab']) {
    if (ver === 'old' && menu === 'standard') continue;
    await run(ver, menu, v);
  }
})();
