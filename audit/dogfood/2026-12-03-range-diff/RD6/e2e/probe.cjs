const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  page.on('console', (m) => console.log('[console]', m.type(), m.text()));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto('http://localhost:5676/?view=orders');
  await page.waitForSelector('.ssg-body-row');
  const info = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map((r) => ({ cls: r.className, pane: r.getAttribute('data-pane'), idx: r.getAttribute('aria-rowindex'), key: r.getAttribute('data-row-key'), html: r.outerHTML.slice(0, 600) }));
    return { rows, bottom: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.outerHTML.slice(0, 1500) };
  });
  console.log(JSON.stringify(info, null, 2));
  await page.screenshot({ path: 'probe.png' });
  await browser.close();
})();
