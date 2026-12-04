const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000');
  for (const [q, r] of [['セット', '組'], ['1,4', '9,9'], ['P-0000', 'X'], ['2026-01', '2025-01'], ['ML', 'ml'], ['事務用品', '事務用品']]) {
    await page.goto('http://localhost:5663/?rows=2000'); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
    await L.openReplace(page, q, r);
    await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const m1 = await page.locator('.ssg-find-bar-message').textContent();
    const live = await page.evaluate(() => document.querySelector('.ssg-find-bar-message')?.getAttribute('aria-live') ?? document.querySelector('.ssg-find-bar [aria-live]:not(.ssg-find-bar-count)')?.outerHTML.slice(0, 120));
    const res = await L.clickReplaceAll(page);
    console.log(`[${q}→${r}] 置換: 「${m1}」 / すべて置換: 「${res.msg}」 changed=${(await L.diffRows(page)).n}`);
  }
  await browser.close();
})();
