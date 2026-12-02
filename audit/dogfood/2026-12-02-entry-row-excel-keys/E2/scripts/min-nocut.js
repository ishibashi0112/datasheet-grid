const { open, printLogs } = require('./lib');
(async () => {
  for (const v of ['bare-nocut', 'bare', 'bare-cutobj', 'bare-excel']) {
    const { browser, page, logs } = await open({ path: '/min?v=' + v });
    await page.locator('[role=row][data-row-key="a"] [data-ssg-col-key="name"]').first().click();
    await page.keyboard.press('Control+x');
    await page.locator('[role=row][data-row-key="c"] [data-ssg-col-key="name"]').first().click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    console.log(v, await page.evaluate(() => window.__rows.map((r) => r.name).join(',')));
    printLogs(logs, (l) => l.type === 'warning' || l.type === 'error');
    await browser.close();
  }
})();
