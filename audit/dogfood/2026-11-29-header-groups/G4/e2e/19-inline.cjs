const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees/inline');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1500);
  const r0 = await page.evaluate(() => window.__renders());
  const b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-toggle').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(600);
  const st = await page.evaluate(() => ({ groups: [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.textContent + (e.classList.contains('ssg-col-group-cell--closed') ? '(closed)' : '')).join(','), hdr: [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).join(',') }));
  const r1 = await page.evaluate(() => window.__renders());
  await page.click('[data-testid=bump]');
  await page.click('[data-testid=bump]');
  await page.waitForTimeout(400);
  const st2 = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.textContent + (e.classList.contains('ssg-col-group-cell--closed') ? '(closed)' : '')).join(','));
  // 選択してから再描画
  const t = await page.locator('.ssg-col-group-cell[data-ssg-col-group="basic"]').boundingBox();
  await page.mouse.click(t.x + 30, t.y + t.height / 2);
  await page.click('[data-testid=bump]');
  await page.waitForTimeout(300);
  const bar = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((e) => e.textContent).join(' | '));
  await page.waitForTimeout(1500);
  const r2 = await page.evaluate(() => window.__renders());
  console.log({ r0, r1, st, st2, bar, r2 });
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
