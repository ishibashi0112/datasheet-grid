const { open, shot, verifyRendered, cellAtHeader, pagerClick } = require('./common.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5685';
  const log = (...a) => console.log(...a);
  // custom bar
  {
    const { browser, page, logs } = await open(`${base}/?mode=signal&bar=custom&delay=1500&savefail=0`);
    await page.waitForTimeout(300);
    log('custom bar while loading', await page.evaluate(() => document.querySelector('[data-testid="custom-bar"]')?.textContent), 'grid pager?', await page.evaluate(() => !!document.querySelector('.ssg-pager')));
    await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    log('custom bar loaded', await page.evaluate(() => document.querySelector('[data-testid="custom-bar"]')?.textContent));
    await page.click('[data-testid="custom-bar"] button:has-text("次へ")');
    await page.waitForTimeout(300);
    log('after 次へ', await page.evaluate(() => document.querySelector('[data-testid="custom-bar"]')?.textContent), JSON.stringify(await page.evaluate(() => window.__pg5.grid().getPageInfo())), JSON.stringify((await verifyRendered(page)).problems));
    await page.click('[data-testid="custom-bar"] button:has-text("次へ")');
    await page.click('[data-testid="custom-bar"] button:has-text("次へ")');
    await page.waitForTimeout(300);
    log('after 次へ x3', await page.evaluate(() => document.querySelector('[data-testid="custom-bar"]')?.textContent));
    // ハンドルから setPage → バーが追従するか
    await page.evaluate(() => window.__pg5.grid().setPage(59));
    await page.waitForTimeout(300);
    log('after setPage(59)', await page.evaluate(() => document.querySelector('[data-testid="custom-bar"]')?.textContent), 'next disabled', await page.evaluate(() => document.querySelectorAll('[data-testid="custom-bar"] button')[1].disabled));
    // 再読み込み中の ctx.loading
    await page.click('[data-testid="reload"]');
    await page.waitForTimeout(200);
    log('custom bar reloading', await page.evaluate(() => document.querySelector('[data-testid="custom-bar"]')?.textContent));
    await shot(page, 't13-custom-bar.png');
    log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 2000));
    await browser.close();
  }
  // bar none: 帯
  for (const width of [1280, 520, 360]) {
    const { browser, page, logs } = await open(`${base}/?mode=signal&bar=none&delay=200&savefail=0`, { viewport: { width, height: 700 } });
    await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__pg5.grid().setPage(2));
    await page.waitForTimeout(300);
    log(`band ${width}`, await page.evaluate(() => { const p = document.querySelector('.ssg-pager'); return p ? p.className + ' | ' + p.textContent : null; }));
    await shot(page, `t13-band-${width}.png`);
    await browser.close();
  }
  // default bar narrow
  for (const width of [700, 420]) {
    const { browser, page, logs } = await open(`${base}/?mode=signal&delay=200&savefail=0`, { viewport: { width, height: 700 } });
    await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => window.__pg5.grid().setPage(2));
    await page.waitForTimeout(300);
    log(`bar ${width}`, await page.evaluate(() => { const p = document.querySelector('.ssg-pager'); return p ? p.className + ' | ' + p.textContent : null; }));
    await shot(page, `t13-bar-${width}.png`);
    await browser.close();
  }
})();
