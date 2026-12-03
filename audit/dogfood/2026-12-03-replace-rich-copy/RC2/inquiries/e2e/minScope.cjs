// minimal repro: In selection scope is dropped once every row of the range leaves the filter; next Replace writes outside the range
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:3662/min', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.fill('.ssg-root input[placeholder]', 'Corp.');
  await page.waitForTimeout(800);
  // filtered rows: r1, r4, r7, ... ; select name..note of r1..r4
  await page.locator('[data-row-key="r1"] [data-ssg-col-key="name"]').click();
  await page.locator('[data-row-key="r4"] [data-ssg-col-key="note"]').click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  const inputs = page.locator('.ssg-find-bar-input');
  await inputs.nth(0).waitFor();
  await page.locator('.ssg-find-bar-check input').click();
  await inputs.nth(0).fill('Corp.');
  await page.waitForTimeout(400);
  await inputs.nth(1).fill('Inc.');
  for (let i = 0; i < 6; i++) {
    await page.locator('.ssg-find-bar button', { hasText: /^置換$/ }).click();
    await page.waitForTimeout(300);
    const s = await page.evaluate(() => ({
      count: document.querySelector('.ssg-find-bar-count')?.textContent,
      inSel: document.querySelector('.ssg-find-bar-check input')?.checked,
      changed: globalThis.__min.rows().filter((r) => r.name.includes('Inc.') || r.note.includes('Inc.')).map((r) => r.id).join(','),
    }));
    console.log(`置換 ${i + 1}:`, JSON.stringify(s));
  }
  await browser.close();
})();
