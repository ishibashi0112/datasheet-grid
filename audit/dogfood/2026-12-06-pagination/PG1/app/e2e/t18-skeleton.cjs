const { open, waitLoaded, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=3&size=50');
  await page.waitForSelector('.ssg-root--loading');
  await page.waitForTimeout(200);
  const info = await page.evaluate(() => ({
    skeletonRows: document.querySelectorAll('[aria-hidden="true"] .ssg-skeleton-bar').length,
    hiddenWrappers: [...document.querySelectorAll('.ssg-skeleton-bar')].slice(0, 1).map((e) => { let n = e; while (n && !n.getAttribute?.('aria-hidden')) n = n.parentElement; return n?.className; }),
    rowcount: document.querySelector('[role="grid"]').getAttribute('aria-rowcount'),
    topChip: document.querySelector('.ssg-bar-container .ssg-bar-chip')?.textContent,
    pager: document.querySelector('.ssg-pager')?.innerText.replace(/\n/g, ' '),
    noRows: document.body.innerText.includes('表示する行がありません'),
  }));
  console.log(JSON.stringify(info));
  await page.mouse.click(400, 300);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.type('abc');
  await page.keyboard.press('Control+c');
  console.log('after click/keys', JSON.stringify(await page.evaluate(() => ({ sel: window.__pg1.grid.current.getSelection(), active: document.activeElement.className, editor: !!document.querySelector('.ssg-cell-editor-input') }))));
  await waitLoaded(page);
  console.log('loaded', JSON.stringify(await page.evaluate(() => ({ sel: window.__pg1.grid.current.getSelection(), page: window.__pg1.grid.current.getPageInfo().page }))));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
