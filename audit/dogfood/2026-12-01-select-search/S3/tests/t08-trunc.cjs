const { launch, BASE, shot, cellOf } = require('./lib.cjs');
(async () => {
  const { browser, page } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  await cellOf(page, 'E00030', 'managerId').dblclick();
  await page.waitForTimeout(1200);
  const m = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].slice(0, 6).map((o) => {
    const l = o.querySelector('.ssg-select-editor-option-label');
    const d = o.querySelector('.ssg-select-editor-option-description');
    return { opt: o.clientWidth, label: [l.clientWidth, l.scrollWidth], desc: d ? [d.clientWidth, d.scrollWidth] : null, text: l.textContent };
  }));
  console.log(JSON.stringify(m, null, 0));
  await page.screenshot({ path: shot('08-trunc.png'), clip: { x: 660, y: 500, width: 280, height: 300 } });
  await browser.close();
})();
