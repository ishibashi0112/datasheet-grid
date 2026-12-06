const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const h = await page.evaluate(() => { const el = [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].find((e) => e.textContent.includes('単位')); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(h.x + 20, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(500);
  console.log('column menu items', await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]')].map((e) => e.textContent.trim())));
  await page.screenshot({ path: __dirname + '/shots/13_colmenu.png' });
  await browser.close();
})();
