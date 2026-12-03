// minimal repro: copyHeaders + Escape before paste -> header row pasted as values and one extra row overwritten
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:3662' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3662/min', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  const cell = (r, c) => page.locator(`[data-row-key="${r}"] [data-ssg-col-key="${c}"]`);
  for (const esc of [false, true]) {
    await cell('r2', 'name').click();
    await cell('r3', 'note').click({ modifiers: ['Shift'] });
    await page.keyboard.press('Control+c');
    await page.waitForTimeout(300);
    const dotted = await page.evaluate(() => !!document.querySelector('.ssg-copy-range-overlay'));
    if (esc) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
    const dottedAfter = await page.evaluate(() => !!document.querySelector('.ssg-copy-range-overlay'));
    await cell('r10', 'name').click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(400);
    const rows = await page.evaluate(() => globalThis.__min.rows().filter((r) => ['r10', 'r11', 'r12'].includes(r.id)).map((r) => `${r.id}: ${r.name} | ${r.note}`));
    console.log(esc ? 'Esc then paste' : 'paste right away', { dotted, dottedAfter }, rows);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
  }
  await browser.close();
})();
