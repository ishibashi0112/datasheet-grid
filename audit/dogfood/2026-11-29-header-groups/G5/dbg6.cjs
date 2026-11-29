const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ url: 'http://127.0.0.1:5605/min.html?case=narrow', viewport: { width: 900, height: 500 } });
  const t = await page.$('.ssg-col-group-cell[data-ssg-col-group="g1"] .ssg-col-group-title');
  console.log('attrs', await t.evaluate((e) => [...e.attributes].map((a) => `${a.name}=${a.value}`).join(' ') + ' | cell: ' + [...e.closest('.ssg-col-group-cell').attributes].map((a) => `${a.name}=${a.value.slice(0, 40)}`).join(' ')));
  const b = await t.boundingBox();
  await page.mouse.move(b.x + 5, b.y + b.height / 2);
  await page.waitForTimeout(1200);
  const tip = await page.evaluate(() => [...document.querySelectorAll('[role=tooltip], .ssg-tooltip')].map((e) => e.textContent).join(' | '));
  console.log('tooltip on hover:', tip || '(none)');
  await shot(page, 'dbg6-hover', { x: 0, y: 0, width: 600, height: 200 });
  await browser.close();
})();
