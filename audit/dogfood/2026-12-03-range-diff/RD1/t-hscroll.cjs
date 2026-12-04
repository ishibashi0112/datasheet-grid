const { launch, checkDecorations, checkLabels, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ width: 1000, height: 800 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  const sc = () => page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); return [s.scrollLeft, s.scrollWidth, s.clientWidth]; });
  console.log('scroll', await sc());
  for (const x of [0, 200, 330, 420, 600]) {
    await page.evaluate((x) => { document.querySelector('.ssg-scroll-container').scrollLeft = x; }, x);
    await sleep(500);
    const c = await checkDecorations(page);
    const l = await checkLabels(page);
    console.log(`== x=${x} cells=${c.checkedCells} frames=${c.checkedFrames} problems=${c.problems.length}`, c.problems.slice(0, 4));
    console.log('   ', l.map((v) => `${v.id}:${v.label.join(',')}`).join(' '));
    await page.screenshot({ path: `shots/h-${x}.png` });
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
