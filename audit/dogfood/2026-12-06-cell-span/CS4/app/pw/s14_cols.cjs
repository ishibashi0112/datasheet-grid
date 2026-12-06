const L = require('./lib.cjs');
const headerBox = (page, text) => page.evaluate((text) => { const el = [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].find((e) => e.textContent.trim().startsWith(text)); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, html: el.innerHTML.slice(0, 600) }; }, text);
const subSpan = (page) => page.evaluate(() => [...document.querySelectorAll('.invoice-grid [data-row-key="INV-2026-0001-S"] .ssg-body-cell')].map((el) => `${el.getAttribute('data-ssg-col-key')}${el.getAttribute('aria-colspan') ? 'x' + el.getAttribute('aria-colspan') : ''}=${el.textContent}`));
(async () => {
  const { browser, page, logs } = await L.open();
  let h = await headerBox(page, '単価');
  console.log(h.html);
  // 単価を右に固定
  await page.mouse.click(h.x + 20, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: /列の固定/ }).click();
  await page.waitForTimeout(300);
  console.log('pin submenu', await page.evaluate(() => [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].map((e) => e.textContent.trim())));
  await page.getByRole('menuitemradio', { name: /右/ }).click();
  await page.waitForTimeout(500);
  console.log('after pin right: headers', await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].map((e) => e.textContent.trim().replace('⋮', ''))));
  console.log('   subtotal row cells', await subSpan(page));
  await page.screenshot({ path: __dirname + '/shots/14_pin_right.png', clip: { x: 0, y: 140, width: 1400, height: 300 } });
  const sp = await page.evaluate(() => window.__app.grid().getExportData({ includeCellSpans: true }).cellSpans.slice(0, 3));
  console.log('   export spans', JSON.stringify(sp));
  // 列のリセット
  h = await headerBox(page, '単価');
  await page.mouse.click(h.x + 20, h.y + h.h / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '列のリセット' }).click();
  await page.waitForTimeout(500);
  console.log('after reset headers', await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].map((e) => e.textContent.trim().replace('⋮', ''))));
  // 金額を数量の右へドラッグ(見出しの掴み手)
  h = await headerBox(page, '金額');
  await page.mouse.move(h.x + h.w / 2, h.y + h.h / 2);
  await page.waitForTimeout(300);
  const grip = await page.evaluate(() => { const el = [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].find((e) => e.textContent.trim().startsWith('金額')); const g = el.querySelector('[class*="grip"], [class*="drag"]'); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, cls: g.className }; });
  console.log('grip', grip);
  const q = await headerBox(page, '数量');
  if (grip) {
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(grip.x + (q.x + q.w - 5 - grip.x) * i / 12, grip.y); await page.waitForTimeout(30); }
    await page.mouse.up();
    await page.waitForTimeout(800);
  }
  console.log('after drag headers', await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [role="columnheader"]')].map((e) => e.textContent.trim().replace('⋮', ''))));
  console.log('   subtotal row cells', await subSpan(page));
  await page.screenshot({ path: __dirname + '/shots/14_drag.png', clip: { x: 0, y: 140, width: 1400, height: 300 } });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
