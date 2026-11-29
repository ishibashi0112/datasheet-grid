// 開閉の途中のフレーム(motion="on")と、行のグループの開閉(animateRows)
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  await page.selectOption('select', 'on');
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(500);
  const jb = await (await page.$('button[aria-label="2027年1月 を閉じる"]')).boundingBox();
  await page.mouse.click(jb.x + 10, jb.y + 10);
  for (const t of [30, 80, 160, 400]) {
    await page.waitForTimeout(t === 30 ? 30 : t - [30, 80, 160, 400][[30, 80, 160, 400].indexOf(t) - 1]);
    await shot(page, `15-close-${t}ms`, { x: 500, y: 88, width: 900, height: 250 });
  }
  // 開く
  const jb2 = await (await page.$('button[aria-label="2027年1月 を開く"]')).boundingBox();
  await page.mouse.click(jb2.x + 10, jb2.y + 10);
  for (const t of [30, 80, 160, 400]) {
    await page.waitForTimeout(t === 30 ? 30 : t - [30, 80, 160, 400][[30, 80, 160, 400].indexOf(t) - 1]);
    await shot(page, `15-open-${t}ms`, { x: 500, y: 88, width: 900, height: 250 });
  }
  // 行のグループ(鈴木)を閉じる / 開く
  await page.click('.ssg-group-toggle');
  await page.waitForTimeout(80);
  await shot(page, '15-rowgroup-80ms', { x: 0, y: 88, width: 1400, height: 400 });
  await page.waitForTimeout(500);
  await page.click('.ssg-group-toggle');
  await page.waitForTimeout(80);
  await shot(page, '15-rowgroup-open-80ms', { x: 0, y: 88, width: 1400, height: 400 });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
