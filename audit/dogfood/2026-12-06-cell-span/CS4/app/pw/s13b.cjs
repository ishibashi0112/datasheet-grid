const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const h = await page.evaluate(() => { const el = [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].find((e) => e.textContent.includes('単位')); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(h.x + 20, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(400);
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: __dirname + '/shots/13b_panel.png' });
  const boxes = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] input[type="checkbox"]')].map((i) => ({ label: i.closest('label')?.textContent?.trim() || i.getAttribute('aria-label'), checked: i.checked, disabled: i.disabled })));
  console.log('panel checkboxes', boxes);
  const unit = page.locator('[role="dialog"] label', { hasText: '単位' }).first();
  if (await unit.count()) { await unit.click(); await page.waitForTimeout(500); }
  console.log('visible cols after', await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].map((e) => e.textContent.trim())));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.screenshot({ path: __dirname + '/shots/13b_after.png', clip: { x: 0, y: 140, width: 1100, height: 300 } });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
