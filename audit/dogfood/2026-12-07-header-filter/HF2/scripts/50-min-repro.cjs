// Minimal repros on /min (full SpreadsheetGrid) and /min?lite
const { chromium } = require('playwright');
const BASE = 'http://localhost:3772';
const field = (page, key) => page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`).first();
(async () => {
  const browser = await chromium.launch();
  for (const q of ['', '?lite']) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto(BASE + '/min' + q, { waitUntil: 'networkidle' });
    await page.waitForSelector('.ssg-header-filter-row');
    await page.waitForTimeout(500);
    const pop = page.locator('.ssg-filter-popover');
    console.log('=====', '/min' + q);
    // R1: popover stays open after moving to another field; Esc doesn't close it
    await field(page, 'amount').locator('input').click();
    await page.keyboard.press('Alt+ArrowDown');
    await pop.waitFor(); await page.waitForTimeout(300);
    await field(page, 'name').locator('input').click();
    await page.waitForTimeout(300);
    console.log('R1 popover after clicking Name field:', await pop.count());
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    console.log('R1 popover after Esc x2 (focus ' + await page.evaluate(() => document.activeElement.className) + '):', await pop.count());
    await page.screenshot({ path: `shots/50-min-popover${q.replace('?', '-')}.png` });
    const b = await field(page, 'name').boundingBox();
    await page.mouse.click(b.x + 20, b.y + b.height + 50);
    await page.waitForTimeout(300);
    console.log('R1 popover after clicking a body cell:', await pop.count());
    // R2: date range with a hyphen
    const d = field(page, 'day').locator('input');
    await d.click(); await page.keyboard.type('12/1-12/31'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    console.log('R2 "12/1-12/31":', await d.getAttribute('aria-invalid'), JSON.stringify(await page.evaluate(() => window.g.current.getState().filters.columnFilters.day)), 'rows', await page.evaluate(() => window.g.current.getRowCounts().shown));
    await page.keyboard.press('Control+A'); await page.keyboard.type('2026/3/1-2026/3/31'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    console.log('R2 "2026/3/1-2026/3/31":', await d.getAttribute('aria-invalid'), JSON.stringify(await page.evaluate(() => window.g.current.getState().filters.columnFilters.day)), 'rows', await page.evaluate(() => window.g.current.getRowCounts().shown));
    await page.keyboard.press('Tab'); await page.waitForTimeout(200);
    console.log('R2 field after leaving:', await d.inputValue());
    console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
    await ctx.close();
  }
  // R3: operator button vs typed operator (ops on)
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/min?ops', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-header-filter-row'); await page.waitForTimeout(500);
  const a = field(page, 'amount');
  const face = () => a.evaluate((el) => el.querySelector('.ssg-header-filter-operator-face')?.textContent + ' / input=' + el.querySelector('input').value);
  const parsed = () => page.evaluate(() => JSON.stringify(window.g.current.getState().filters.columnFilters.amount?.parsed ?? null));
  await a.locator('select').selectOption('lt');
  await a.locator('input').click(); await page.keyboard.type('>1000'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('R3 button "<" + typed ">1000" + Enter:', await face(), await parsed(), 'rows', await page.evaluate(() => window.g.current.getRowCounts().shown));
  await page.screenshot({ path: 'shots/50-min-op-mismatch.png', clip: { x: 0, y: 0, width: 600, height: 120 } });
  await page.keyboard.press('Control+A'); await page.keyboard.type('1000..2000'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('R3 button "<" + typed "1000..2000" + Enter:', await face(), await parsed());
  await a.locator('select').selectOption('gt'); await page.waitForTimeout(300);
  console.log('R3 then button changed to ">" (value kept):', await face(), await parsed());
  await page.keyboard.press('Tab'); await page.waitForTimeout(300);
  console.log('R3 after leaving:', await face(), await parsed());
  await browser.close();
})();
