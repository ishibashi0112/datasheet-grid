const { launch, BASE, shot, cellOf, rowOf, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1500);
  const hdr = page.locator('[role=columnheader]', { hasText: 'Department' }).first();
  log('header html', (await hdr.evaluate((e) => e.outerHTML)).slice(0, 600));
  await hdr.hover();
  const btn = hdr.locator('button').first();
  await btn.click();
  await page.waitForTimeout(300);
  const menuText = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role=menuitem], [role=menu] [role=menuitemradio]')].map((e) => e.textContent));
  log('menu', JSON.stringify(menuText));
  await page.screenshot({ path: shot('14-menu.png'), clip: { x: 300, y: 100, width: 700, height: 500 } });
  const filterItem = page.locator('[role=menuitem]', { hasText: /Filter/ }).first();
  await filterItem.click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('14-filter.png'), clip: { x: 300, y: 100, width: 700, height: 600 } });
  const popText = await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.slice(0, 600));
  log('filter popover', JSON.stringify(popText));
  // search for kana in filter search box
  const search = page.locator('.ssg-filter-popover input[type=text], .ssg-filter-popover input[type=search]').first();
  if (await search.count()) {
    await search.fill('えいぎょう');
    await page.waitForTimeout(300);
    log('filter search kana ->', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.slice(0, 300))));
    await search.fill('D10');
    await page.waitForTimeout(300);
    log('filter search code ->', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.slice(0, 300))));
    await search.fill('sales');
    await page.waitForTimeout(300);
    log('filter search label ->', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-filter-popover')?.innerText.slice(0, 300))));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
  }
  log('after filter: bar', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-root')?.innerText.slice(0, 200))));
  // jp residue in whole document UI chrome
  const residue = await page.evaluate((src) => {
    const re = new RegExp(src);
    const out = [];
    for (const el of document.querySelectorAll('.ssg-root *, .ssg-filter-popover *, .ssg-menu-panel *')) {
      if (el.closest('.ssg-body-cell')) continue;
      for (const a of ['aria-label', 'title', 'placeholder']) { const v = el.getAttribute(a); if (v && re.test(v)) out.push(a + '=' + v); }
      for (const n of el.childNodes) if (n.nodeType === 3 && re.test(n.textContent)) out.push('text=' + n.textContent);
    }
    return [...new Set(out)].slice(0, 20);
  }, CJK.source);
  log('JP residue outside cells', JSON.stringify(residue));
  // now edit a filtered row's department to something outside the filter
  await page.waitForTimeout(300);
  const firstKey = await page.evaluate(() => document.querySelector('.ssg-body-row')?.dataset.rowKey);
  await cellOf(page, firstKey, 'department').click();
  await page.keyboard.type('legal', { delay: 50 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  log('edited', firstKey, 'to legal ->', (await rowOf(page, firstKey))?.department, 'still visible?', await page.evaluate((k) => !!document.querySelector(`.ssg-body-row[data-row-key="${k}"]`), firstKey));
  await page.screenshot({ path: shot('14-after-edit-filtered.png') });
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
