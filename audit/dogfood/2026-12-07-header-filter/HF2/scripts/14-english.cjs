const { open, counts, filters, field } = require('./lib.cjs');
const jpscan = require('./jpscan.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders');
  await page.waitForTimeout(800);
  await jpscan(page, 'initial with summary');
  console.log('chips:', await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip, [class*=chip]')].map((c) => c.textContent).filter(Boolean).slice(0, 12)));
  await page.screenshot({ path: 'shots/14-initial.png' });
  // hover the summary
  const sum = field(page, 'amount').locator('.ssg-header-filter-summary');
  console.log('summary html:', await sum.evaluate((e) => e.outerHTML));
  await sum.hover(); await page.waitForTimeout(900);
  console.log('tooltip:', await page.evaluate(() => document.querySelector('.ssg-tooltip--visible')?.textContent));
  await sum.click();
  await page.waitForSelector('.ssg-filter-popover');
  await page.waitForTimeout(500);
  await jpscan(page, 'amount popover with 2 conditions');
  console.log('popover text:', await page.evaluate(() => document.querySelector('.ssg-filter-popover').innerText.replace(/\n+/g, ' | ')));
  await page.screenshot({ path: 'shots/14-amount-popover.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // Customer (text) popover via Alt+Down
  for (const key of ['customer', 'orderedAt', 'region', 'status']) {
    const f = field(page, key);
    const inp = f.locator('input');
    if (await inp.count()) { await inp.click(); await page.keyboard.press('Alt+ArrowDown'); }
    else { await f.locator('button').first().click(); }
    await page.waitForSelector('.ssg-filter-popover');
    await page.waitForTimeout(500);
    // click "+ Add condition" if any
    const add = page.locator('.ssg-filter-popover').getByText('+ Add condition');
    if (await add.count()) { await add.first().click(); await page.waitForTimeout(300); }
    await jpscan(page, key + ' popover');
    console.log(key, 'popover text:', await page.evaluate(() => document.querySelector('.ssg-filter-popover').innerText.replace(/\n+/g, ' | ').slice(0, 600)));
    await page.screenshot({ path: `shots/14-${key}-popover.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  // column menu
  const hdr = page.locator('.ssg-header-cell').filter({ hasText: 'Customer' }).first();
  await hdr.hover();
  await page.waitForTimeout(300);
  const menuBtn = hdr.locator('button, [role=button]').last();
  console.log('menu btn aria:', await menuBtn.getAttribute('aria-label'));
  await menuBtn.click();
  await page.waitForTimeout(500);
  await jpscan(page, 'column menu');
  await page.keyboard.press('Escape');
  // tool panel via chip bar "Manage filters"? open via handle
  await page.evaluate(() => window.__hf2.grid.openFilterManager());
  await page.waitForTimeout(1200);
  await jpscan(page, 'tool panel');
  console.log('tool panel text:', await page.evaluate(() => (document.querySelector('.ssg-tool-panel, [role=dialog]')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 800)));
  await page.screenshot({ path: 'shots/14-toolpanel.png' });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
