const { open, BASE } = require('./lib.cjs');
const snap = (page) => page.evaluate(() => {
  const sc = document.querySelector('.ssg-scroll-container');
  const vis = (el) => el && el.offsetParent !== null;
  const roots = [...document.querySelectorAll('.ssg-root')];
  const root = roots.find((r) => r.getClientRects().length > 0);
  const scope = root || document;
  const s = scope.querySelector('.ssg-scroll-container');
  return {
    roots: roots.length,
    scroll: s ? [s.scrollLeft, s.scrollTop] : null,
    closed: window.__grid?.getState().closedColumnGroups,
    groups: [...scope.querySelectorAll('.ssg-col-group-cell')].map((el) => { const r = el.getBoundingClientRect(); const l = el.querySelector('.ssg-col-group-label')?.getBoundingClientRect(); return `${el.getAttribute('data-ssg-col-group')}[${Math.round(r.x)},${Math.round(r.width)}|${l ? Math.round(l.x) : '-'}]`; }).join(' '),
    bar: [...scope.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((e) => e.textContent).join(' | '),
  };
});
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1000);
  const b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-toggle').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(300);
  const t = await page.locator('.ssg-col-group-cell[data-ssg-col-group="attCur"] .ssg-col-group-title').boundingBox();
  await page.mouse.click(t.x + 5, t.y + t.height / 2);
  await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); s.scrollLeft = 400; s.scrollTop = 3000; });
  await page.waitForTimeout(500);
  console.log('before:', JSON.stringify(await snap(page)));
  await page.screenshot({ path: 'shots/15-before.png', clip: { x: 0, y: 110, width: 1400, height: 300 } });
  await page.click('[data-testid=nav-settings]');
  await page.waitForSelector('text=通知やアカウントの設定');
  await page.waitForTimeout(800);
  console.log('on settings: roots in DOM', await page.evaluate(() => document.querySelectorAll('.ssg-root').length));
  await page.click('[data-testid=nav-employees]');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1000);
  console.log('back(link):', JSON.stringify(await snap(page)));
  await page.screenshot({ path: 'shots/15-back-link.png', clip: { x: 0, y: 110, width: 1400, height: 300 } });
  await page.click('[data-testid=nav-home]');
  await page.waitForTimeout(800);
  await page.goBack();
  await page.waitForTimeout(1200);
  console.log('back(history):', JSON.stringify(await snap(page)));
  await page.screenshot({ path: 'shots/15-back-history.png', clip: { x: 0, y: 110, width: 1400, height: 300 } });
  // 幅を変えてからもどる(隠れている間に画面の幅が変わる)
  await page.click('[data-testid=nav-settings]');
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.waitForTimeout(400);
  await page.click('[data-testid=nav-employees]');
  await page.waitForTimeout(1200);
  console.log('back after resize:', JSON.stringify(await snap(page)));
  await page.screenshot({ path: 'shots/15-back-resized.png', clip: { x: 0, y: 110, width: 900, height: 300 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
