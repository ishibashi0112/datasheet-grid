const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const openPanel = async () => {
    const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
    const ob = await owner.boundingBox();
    await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
    await owner.locator('button').last().click(); await page.waitForTimeout(300);
    await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  };
  await openPanel();
  const panel = page.locator('[role="dialog"]').first();
  const dumpPanel = async () => page.evaluate(() => {
    const p = document.querySelector('[role="dialog"]');
    return [...p.querySelectorAll('li, [role="listitem"], .ssg-col-panel-item, [class*="item"]')].filter((el) => el.children.length && el.querySelector('input,button')).slice(0, 40).map((el) => {
      const r = el.getBoundingClientRect();
      const inp = el.querySelector('input[type="checkbox"], [role="checkbox"], button[aria-pressed]');
      return `${Math.round(r.x)} ${el.className.slice(0, 50)} "${el.textContent.trim().slice(0, 30)}" pressed=${inp?.getAttribute('aria-pressed')} checked=${inp?.checked} ind=${inp?.indeterminate} ariaChecked=${inp?.getAttribute('aria-checked')} tip=${el.querySelector('[data-ssg-tooltip]')?.getAttribute('data-ssg-tooltip')}`;
    });
  });
  console.log((await dumpPanel()).join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
