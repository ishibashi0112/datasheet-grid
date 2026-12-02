const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const q of ['?noCreateRow', '?noKey', '?readOnly', '']) {
    const page = await browser.newPage();
    const logs = []; page.on('console', (m) => { if (!/vite/.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
    await page.goto('http://127.0.0.1:5645/min.html' + q); await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(300);
    console.log(q || '(full)', 'input row', await page.evaluate(() => !!document.querySelector('.ssg-body-row--new')), '\n  ' + (logs.join('\n  ') || '(no console)'));
    await page.close();
  }
  await browser.close();
})();
