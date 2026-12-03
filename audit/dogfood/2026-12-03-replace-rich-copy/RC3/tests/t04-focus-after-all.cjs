// すべて置換を押した後のフォーカスと Esc / Ctrl+Z
const { open, shot } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/?rows=2000';
const mode = process.argv[3] ?? 'mouse';
(async () => {
  const { browser, page, logs } = await open(url);
  const desc = () => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}.${a.className} ${a.getAttribute('aria-label') ?? a.textContent?.slice(0, 20)}` : 'null'; });
  await page.locator('[data-row-key="3"] [data-ssg-col-key="maker"]').first().click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(500);
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  if (mode === 'mouse') {
    await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  } else {
    // 置換後の欄 → Tab で 置換 → Tab で すべて置換 → Enter
    await page.keyboard.press('Tab'); console.log('tab1', await desc());
    await page.keyboard.press('Tab'); console.log('tab2', await desc());
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(1000);
  console.log('after replaceAll focus:', await desc());
  console.log('msg:', await page.locator('.ssg-find-bar-message').textContent());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('after Esc: bar open =', await page.locator('.ssg-find-bar').count(), 'focus:', await desc());
  const before = await page.evaluate(() => window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length);
  console.log('(株) rows before Ctrl+Z', before, 'after', after);
  await shot(page, `04-${mode}-after-esc`);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
