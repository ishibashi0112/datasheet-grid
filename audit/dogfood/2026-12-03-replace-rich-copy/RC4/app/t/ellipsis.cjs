// 省略記号(…)で隠れた当たり
const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ query: '/?fail=0', dsf: 2 });
  await page.locator('.ssg-body-cell').nth(1).click();
  await page.keyboard.press('Control+f');
  await page.keyboard.type('窓口へ');
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const m = document.querySelector('.ssg-find-mark--current');
    const cell = m.closest('[role=gridcell]');
    const mr = m.getBoundingClientRect(), cr = cell.getBoundingClientRect();
    return { markLeft: Math.round(mr.left), markRight: Math.round(mr.right), cellRight: Math.round(cr.right), visibleWidth: Math.max(0, Math.round(Math.min(mr.right, cr.right - 8) - mr.left)), text: cell.textContent, title: cell.getAttribute('title'), desc: cell.getAttribute('aria-description') };
  });
  console.log(process.env.TAG, info);
  await shot(page, '12-ellipsis-' + (process.env.TAG || 'x'), { clip: { x: 600, y: 200, width: 450, height: 200 } });
  await browser.close();
})();
