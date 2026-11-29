const { open, BASE } = require('./lib.cjs');
(async () => {
  for (const path of ['/employees/variants?v=noreorder', '/employees']) {
    const { browser, page, logs } = await open();
    await page.goto(BASE + path);
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(1000);
    const h = await page.locator('.ssg-header-row [data-ssg-col-key="name"]').boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
    const mb = await page.locator('.ssg-header-row [data-ssg-col-key="name"] .ssg-icon-btn').boundingBox();
    await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
    await page.getByRole('menuitem', { name: '列の表示' }).click();
    await page.waitForTimeout(800);
    const rows = page.locator('[role=dialog] [role=group][aria-label="基本情報"] .ssg-chooser-row');
    const deptHandle = await rows.nth(1).locator('.ssg-chooser-handle').boundingBox();
    const nameRow = await rows.nth(0).boundingBox();
    const sx = deptHandle.x + deptHandle.width / 2, sy = deptHandle.y + deptHandle.height / 2;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(sx, sy + ((nameRow.y + 3 - sy) * i) / 6);
    await page.waitForTimeout(200);
    await page.mouse.up();
    await page.waitForTimeout(500);
    const hdr = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).slice(0, 5).join(','));
    console.log(path, 'after panel drag:', hdr);
    console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
    await browser.close();
  }
})();
