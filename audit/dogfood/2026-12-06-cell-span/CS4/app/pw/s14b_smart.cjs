const L = require('./lib.cjs');
const headerBox = (page, text) => page.evaluate((text) => { const el = [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].find((e) => e.textContent.trim().startsWith(text)); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, text);
const subSpan = (page) => page.evaluate(() => [...document.querySelectorAll('.invoice-grid [data-row-key="INV-2026-0001-S"] .ssg-body-cell')].map((el) => `${el.getAttribute('data-ssg-col-key')}${el.getAttribute('aria-colspan') ? 'x' + el.getAttribute('aria-colspan') : ''}=${el.textContent}`));
(async () => {
  const { browser, page, logs } = await L.open();
  await page.getByLabel('小計は金額を覆わない').check();
  // まず並びを一度変えて layout を作る(単価を右へ固定)
  let h = await headerBox(page, '単価');
  await page.mouse.click(h.x + 20, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: /列の固定/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('menuitemradio', { name: /右/ }).click();
  await page.waitForTimeout(500);
  console.log('pin right (smart):', await subSpan(page));
  await page.screenshot({ path: __dirname + '/shots/14b_smart_pin.png', clip: { x: 0, y: 140, width: 1400, height: 300 } });
  // 固定をやめる
  h = await headerBox(page, '単価');
  await page.mouse.click(h.x + 20, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: /列の固定/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('menuitemradio', { name: /固定しない/ }).click();
  await page.waitForTimeout(500);
  console.log('unpin (smart):', await subSpan(page), await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].map((e) => e.textContent.trim().replace('⋮', ''))));
  // 単位を隠す(行のオブジェクトは同じまま、答えだけ変わる)
  await page.getByLabel('単位を隠す').check();
  await page.waitForTimeout(500);
  console.log('hide unit (smart):', await subSpan(page));
  await page.getByLabel('単位を隠す').uncheck();
  await page.waitForTimeout(500);
  console.log('show unit (smart):', await subSpan(page));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
