const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup(process.argv[2] || '');
  const b = await L.cellBox(page, 'H-000001', 'content');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  await page.waitForTimeout(1200);
  console.log(await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip, [data-ssg-tooltip]')].map((e) => e.tagName + '.' + e.className + ' => ' + JSON.stringify(e.innerText || e.getAttribute('data-ssg-tooltip')))));
  console.log('aria-description', await page.locator(L.cellSel('H-000001', 'content')).getAttribute('aria-description'));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/dbg6-tooltip.png', clip: { x: 500, y: 100, width: 500, height: 200 } });
  console.log(logs.filter((l) => !l.includes('EFFECT_WRITES')).join('\n'));
  await browser.close();
})();
