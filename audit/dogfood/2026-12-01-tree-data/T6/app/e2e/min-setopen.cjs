const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => m.type() !== 'debug' && !m.text().includes('DevTools') && logs.push(m.text()));
  await page.goto('http://127.0.0.1:5636/min.html?mode=tree');
  await page.waitForSelector('.my-toggle');
  await page.locator('.ssg-body-row[data-row-key="r0"] .my-toggle').click();
  await page.waitForTimeout(300);
  console.log('renderCell の setOpen(false):', await page.evaluate(() => [document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="r0"]').getAttribute('aria-expanded'), JSON.stringify(window.__open ?? []), JSON.stringify(window.__grid.getActiveCell())]));
  await page.locator('.ssg-body-row[data-row-key="r0"] .my-toggle').click();
  await page.waitForTimeout(300);
  console.log('もう一度:', await page.evaluate(() => [document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="r0"]').getAttribute('aria-expanded'), JSON.stringify(window.__open ?? [])]));
  console.log(logs.join('\n'));
  await browser.close();
})();
