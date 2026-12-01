const { launch, cellBox, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' });
  const D = await page.evaluate(() => window.__rows.find((r) => r.title === '部長').id);
  const b = await cellBox(page, D, 'name');
  console.log('box', JSON.stringify(b));
  await page.evaluate(() => document.addEventListener('contextmenu', (e) => { window.__cm = (window.__cm ?? 0) + 1; window.__cmTarget = e.target.className; window.__cmPrevented = e.defaultPrevented; }, true));
  await page.mouse.click(b.x + b.width - 30, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => [window.__cm, window.__cmTarget, document.querySelectorAll('.ssg-menu-panel').length, document.querySelector('.ssg-menu-panel')?.outerHTML.slice(0, 300)]));
  await shot(page, 'dbg2');
  console.log(logs.join('\n'));
  await browser.close();
})();
