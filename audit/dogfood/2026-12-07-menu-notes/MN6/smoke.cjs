const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const msgs = [];
  page.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
  await page.goto('http://127.0.0.1:5786/?motion=off', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.screenshot({ path: process.argv[2] || 'smoke.png' });
  console.log(msgs.join('\n'));
  console.log('pid', browser.process()?.pid);
  await browser.close();
})();
