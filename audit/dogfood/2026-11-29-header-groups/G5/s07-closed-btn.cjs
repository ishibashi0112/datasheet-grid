const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.clear(); sessionStorage.setItem('x', '1'); } } });
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(400);
  const btn = await page.$('button[aria-label="2027年1月 を閉じる"]');
  const bb = await btn.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForTimeout(700);
  const info = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="jan"]');
    const b = cell.querySelector('button');
    const cr = cell.getBoundingClientRect();
    const br = b?.getBoundingClientRect();
    const cs = getComputedStyle(cell);
    const hit = br ? document.elementFromPoint(br.x + br.width / 2, br.y + br.height / 2) : null;
    return { cell: [cr.x, cr.width], btn: br && [br.x, br.width], label: b?.getAttribute('aria-label'), overflow: cs.overflow, hit: hit?.outerHTML.slice(0, 120), inner: cell.innerHTML.slice(0, 600) };
  });
  console.log(JSON.stringify(info, null, 1));
  await page.mouse.move(10, 10);
  await shot(page, '07-jan-closed-zoom', { x: 600, y: 90, width: 300, height: 60 });
  // 1月計の列幅を広げて確かめる? まずはボタンの位置を押してみる
  if (info.btn) {
    await page.mouse.click(info.btn[0] + 10, 132);
    await page.waitForTimeout(600);
    console.log('after click at btn pos: closed=', await page.evaluate(() => document.querySelector('.ssg-col-group-cell[data-ssg-col-group="jan"]').classList.contains('ssg-col-group-cell--closed')), await page.textContent('[data-testid=log]'));
  }
  await browser.close();
})();
