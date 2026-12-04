const { open, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ query: '?initial=imported&deco=200', dsf: 2 });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 90000 });
  await sleep(800);
  await page.locator('input[placeholder="グローバルフィルター"]').click();
  await page.keyboard.type('P10000');
  await sleep(2500);
  const root = await page.locator('.ssg-root').boundingBox();
  await shot(page, '34-top-label', { clip: { x: root.x, y: root.y + 40, width: root.width, height: 160 } });
  console.log(await page.evaluate(() => { const l = document.querySelector('[data-ssg-range-decoration="new-block"] .ssg-range-decoration-label'); const chip = document.querySelector('.ssg-body-row[data-row-key="P100001"] [data-ssg-col-key="status"] .ssg-chip'); const r = (e) => e && [...['left', 'top', 'right', 'bottom'].map((k) => Math.round(e.getBoundingClientRect()[k]))]; return JSON.stringify({ label: r(l), chip: r(chip), labelClass: l?.className }); }));
  await browser.close();
})();
