const { open } = require('./common');
(async () => {
  const { browser, page } = await open('/');
  await page.hover('[role=columnheader][data-ssg-col-key="qty"], .ssg-header-cell:has-text("Qty")');
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => {
    const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.includes('Qty'));
    return h ? h.outerHTML.slice(0, 1500) : 'none';
  }));
  console.log(await page.evaluate(() => [...document.querySelectorAll('button, input')].map((b) => (b.getAttribute('aria-label') || b.getAttribute('placeholder') || b.textContent).slice(0, 40)).filter(Boolean).join(' | ')));
  await browser.close();
})();
