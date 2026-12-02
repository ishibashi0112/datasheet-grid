const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  await page.click('.ssg-body-row[data-row-key="L-000001"] [data-ssg-col-key="name"]');
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(400);
  const m = () => page.evaluate(() => {
    const sc = [...document.querySelectorAll('.ssg-root *')].find((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible');
    const nr = document.querySelector('.ssg-body-row--new[data-pane=center]');
    const r = nr && nr.getBoundingClientRect();
    const tot = document.querySelector('.ssg-total-row');
    const tr = tot && tot.getBoundingClientRect();
    return { cls: sc && sc.className, scrollTop: sc && sc.scrollTop, scrollHeight: sc && sc.scrollHeight, clientHeight: sc && sc.clientHeight, newRowTop: r && r.top, newRowBottom: r && r.bottom, totalTop: tr && tr.top, active: document.querySelector('.ssg-root')?.getAttribute('data-ssg-has-active-cell') };
  });
  console.log('after Ctrl+End', JSON.stringify(await m()));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);
  console.log('after ArrowDown', JSON.stringify(await m()));
  await page.screenshot({ path: 'shots/03-down-to-newrow.png' });
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(400);
  console.log('after wheel', JSON.stringify(await m()));
  await page.screenshot({ path: 'shots/03b-wheel.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
