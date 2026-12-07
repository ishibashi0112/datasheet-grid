process.env.BASE = 'http://localhost:5783/app/dist/index.html';
const { open, click, cellBox, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000&failRate=0&pageScroll=1', { viewport: { width: 1200, height: 700 } });
  await page.evaluate(() => window.scrollTo(0, 200));
  await page.waitForTimeout(300);
  const b = await page.evaluate(() => document.querySelector('[role=row][data-row-key="T000004"] [data-ssg-col-key="memo"]').getBoundingClientRect().toJSON());
  await page.mouse.click(b.x + 20, b.y + 10);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  await page.keyboard.type('ページを流すメモ');
  const d0 = await page.evaluate(() => document.querySelector('[role=dialog]').getBoundingClientRect().toJSON());
  await page.mouse.move(100, 100);
  await page.mouse.wheel(0, 150); // ページを流す(グリッドの外)
  await page.waitForTimeout(400);
  const d1 = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d && d.getBoundingClientRect().toJSON(); });
  const c1 = await page.evaluate(() => document.querySelector('[role=row][data-row-key="T000004"] [data-ssg-col-key="memo"]').getBoundingClientRect().toJSON());
  console.log('page scroll: dialog before y', d0.y, 'after', d1 && d1.y, 'cell y before', b.y, 'after', c1.y, 'still open', !!d1);
  // 別のセルを押す
  const b2 = await page.evaluate(() => document.querySelector('[role=row][data-row-key="T000008"] [data-ssg-col-key="account"]').getBoundingClientRect().toJSON());
  await page.mouse.click(b2.x + 20, b2.y + 10);
  await page.waitForTimeout(400);
  console.log('click other cell: open?', await page.evaluate(() => !!document.querySelector('[role=dialog]')), 'change', JSON.stringify(await page.evaluate(() => window.__mn3.noteChanges.slice(-1)[0]?.change)), 'active', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getActiveCell())), 'focus', JSON.stringify(await activeInfo(page)));
  // Shift+F2 → ページのスクロールバーを動かす(keyboard End)
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('x');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const d2 = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d && d.getBoundingClientRect().toJSON(); });
  const c2 = await page.evaluate(() => document.querySelector('[role=row][data-row-key="T000008"] [data-ssg-col-key="account"]').getBoundingClientRect().toJSON());
  console.log('dialog label', await page.evaluate(() => document.querySelector('[role=dialog]')?.getAttribute('aria-label')));
  console.log('scrollTo(0,0): dialog y', d2 && d2.y, 'cell y', c2.y);
  await page.screenshot({ path: 'shots/note-page-scroll.png' });
  await browser.close();
})();
