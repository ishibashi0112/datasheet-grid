const { open, shot, visibleRows, verifyRendered, cellAtHeader, pagerClick, wheelBody } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=300&savefail=0`);
  await page.waitForFunction(() => window.__pg5.rows().length > 0);
  await page.waitForTimeout(500);
  const log = (...a) => console.log(...a);
  log('P1', JSON.stringify(await verifyRendered(page)));
  // 1 ページ目の顧客のセルを押して、下までスクロール
  let c = await cellAtHeader(page, 3, 'customer');
  await page.mouse.click(c.x, c.y);
  const body = await page.locator('.ssg-root').boundingBox();
  await page.mouse.move(body.x + 500, body.y + 300);
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(50); }
  await page.waitForTimeout(300);
  log('P1 scrolled', JSON.stringify(await verifyRendered(page)));
  await shot(page, `t02-${mode}-p1-scrolled.png`);
  await pagerClick(page, '次のページ');
  await page.waitForTimeout(400);
  const v2 = await verifyRendered(page);
  log('P2', JSON.stringify(v2));
  const sel = await page.evaluate(() => window.__pg5.grid().getSelection?.());
  log('selection after page change', JSON.stringify(sel));
  const act = await page.evaluate(() => [...document.querySelectorAll('[role="gridcell"][aria-selected="true"]')].map((c) => c.closest('[role="row"]').getAttribute('data-row-key') + ':' + c.getAttribute('data-ssg-col-key')));
  log('aria-selected cells', JSON.stringify(act));
  await shot(page, `t02-${mode}-p2.png`);
  // ページの中でスクロールしてから、続けて替える
  await wheelBody(page, 6);
  log('P2 scrolled', JSON.stringify(await verifyRendered(page)));
  await pagerClick(page, 'ページ 5');
  await page.waitForTimeout(400);
  log('P5', JSON.stringify(await verifyRendered(page)));
  const scrollTop = await page.evaluate(() => window.__pg5.grid().getScrollPosition());
  log('scroll after P5', JSON.stringify(scrollTop));
  await pagerClick(page, 'ページ 60');
  await page.waitForTimeout(400);
  log('P60', JSON.stringify(await verifyRendered(page)));
  await shot(page, `t02-${mode}-p60.png`);
  // 素早く続けて押す
  for (let i = 0; i < 8; i++) { await pagerClick(page, '前のページ'); }
  await page.waitForTimeout(400);
  log('after 8 prev', JSON.stringify(await verifyRendered(page)));
  log('pageEvents', JSON.stringify(await page.evaluate(() => window.__pg5.debug.pageEvents.map((e) => e.page))));
  // 表示件数を 100 に
  await page.selectOption('.ssg-pager-size-select', '100');
  await page.waitForTimeout(400);
  log('size100', JSON.stringify(await verifyRendered(page)));
  await wheelBody(page, 20);
  log('size100 scrolled', JSON.stringify(await verifyRendered(page)));
  await shot(page, `t02-${mode}-size100-bottom.png`);
  log('pageEvents', JSON.stringify(await page.evaluate(() => window.__pg5.debug.pageEvents)));
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
