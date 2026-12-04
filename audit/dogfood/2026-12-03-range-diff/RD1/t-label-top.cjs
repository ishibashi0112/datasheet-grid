const { launch, checkLabels, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 2 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  await page.mouse.move(700, 600);
  for (const [name, dy] of [['3rows', 108], ['3rows+4px', 112], ['3rows-6px', 102]]) {
    await page.evaluate((dy) => { document.querySelector('.ssg-scroll-container').scrollTop = dy; }, dy);
    await sleep(500);
    const l = (await checkLabels(page)).find((x) => x.id === 'review');
    console.log(name, JSON.stringify(l));
    const vis = await page.evaluate(() => {
      const label = document.querySelector('[data-ssg-range-decoration="review"] .ssg-range-decoration-label');
      if (!label) return 'no label';
      const r = label.getBoundingClientRect();
      const pts = [];
      for (let y = Math.ceil(r.top) + 1; y < r.bottom; y += 3) { const el = document.elementFromPoint(r.left + r.width / 2, y); pts.push(`${Math.round(y)}:${el === label ? 'LABEL' : (el?.className || el?.tagName)}`); }
      return pts.join(' | ');
    });
    console.log('   topmost at label', vis);
    await page.screenshot({ path: `shots/label-top-${name}.png`, clip: { x: 480, y: 170, width: 380, height: 120 } });
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
