const { open, shot, box } = require('./lib.cjs');
const aria = (page) => page.evaluate(() => {
  const g = document.querySelector('[role=grid]');
  const groups = [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => `${c.getAttribute('data-ssg-col-group')}@${c.closest('[role=row]').getAttribute('aria-rowindex')}:${c.getAttribute('aria-colindex')}+${c.getAttribute('aria-colspan')}${c.classList.contains('ssg-col-group-cell--closed') ? '(closed)' : ''}`);
  const heads = [...document.querySelectorAll('.ssg-header-row [role=columnheader]')].map((c) => `${c.getAttribute('aria-colindex')}:${(c.textContent||'').replace('⋮','').trim()}`);
  return { rowcount: g.getAttribute('aria-rowcount'), colcount: g.getAttribute('aria-colcount'), groups, heads };
});
(async () => {
  const { browser, page, logs } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(400);
  await shot(page, (process.env.TAG||'')+'06-before-close', { x: 0, y: 80, width: 1400, height: 200 });
  console.log(JSON.stringify(await aria(page)));
  // 1月の閉じるボタンを押す
  const btn = await page.$('button[aria-label="2027年1月 を閉じる"]');
  const bb = await btn.boundingBox();
  console.log('jan btn', bb);
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForTimeout(150);
  await shot(page, (process.env.TAG||'')+'06-close-mid', { x: 0, y: 80, width: 1400, height: 200 });
  await page.waitForTimeout(600);
  await shot(page, (process.env.TAG||'')+'06-after-close-jan', { x: 0, y: 80, width: 1400, height: 260 });
  console.log(JSON.stringify(await aria(page)));
  console.log('log', await page.textContent('[data-testid=log]'));
  console.log('scrollLeft', await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollLeft));
  // 外の「週別工数」を閉じる
  const w = await page.$('button[aria-label="週別工数 を閉じる"]');
  const wb = await w.boundingBox();
  await page.mouse.click(wb.x + wb.width / 2, wb.y + wb.height / 2);
  await page.waitForTimeout(700);
  await shot(page, (process.env.TAG||'')+'06-after-close-weekly', { x: 0, y: 80, width: 1400, height: 260 });
  console.log(JSON.stringify(await aria(page)));
  console.log('ls', await page.evaluate(() => localStorage.getItem('g5-schedule-state')));
  // 再読み込みで戻るか
  await page.reload();
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(600);
  console.log('after reload', JSON.stringify(await aria(page)));
  await shot(page, (process.env.TAG||'')+'06-after-reload', { x: 0, y: 80, width: 1400, height: 260 });
  // 週別を開く → 1月はまだ閉じているはず
  const w2 = await page.$('button[aria-label="週別工数 を開く"]');
  console.log('expand btn', !!w2);
  if (w2) { const b2 = await w2.boundingBox(); await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2); }
  await page.waitForTimeout(700);
  console.log('after open weekly', JSON.stringify(await aria(page)));
  await shot(page, (process.env.TAG||'')+'06-open-weekly', { x: 0, y: 80, width: 1400, height: 260 });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
