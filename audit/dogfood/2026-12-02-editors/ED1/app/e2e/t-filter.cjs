const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const h = page.locator('[role="columnheader"][data-ssg-col-key="approvedAt"]').first();
  await h.hover();
  await page.waitForTimeout(200);
  const btns = await h.evaluate((el) => [...el.querySelectorAll('button,[role="button"]')].map((b) => `${b.className}|${b.getAttribute('aria-label')}`));
  out.push('header buttons: ' + JSON.stringify(btns));
  const menuBtn = h.locator('button').last();
  await menuBtn.click();
  await page.waitForTimeout(300);
  await shot(page, 'filter-menu');
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="menuitemradio"]')].map((e) => e.textContent.trim()));
  out.push('menu items: ' + JSON.stringify(items));
  const f = page.locator('[role="menuitem"]', { hasText: 'フィルター' }).first();
  if (await f.count()) { await f.click(); await page.waitForTimeout(800); }
  await shot(page, 'filter-dateset');
  const pop = await page.evaluate(() => { const d = document.querySelector('.ssg-filter-popover, [class*="filter-popover"]'); return d ? d.innerText.slice(0, 800) : 'none'; });
  out.push('popover text: ' + pop);
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
