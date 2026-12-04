const { open } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page } = await open('/');
  const items = () => page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
  const rclick = async (sel) => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.move(b.x + 20, b.y + 10); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' }); await sleep(500); };
  const vi = await page.evaluate(() => window.__rd2.grid().getViewRowIndex('SKU-1205'));
  await page.evaluate((v) => window.__rd2.grid().setScrollPosition({ top: Math.max(0, v - 3) * 36 }), vi);
  await sleep(600);
  await page.evaluate(() => { window.__lastCtx = null; });
  await rclick('[data-row-key="SKU-1205"] [data-ssg-col-key="name"]');
  console.log('added row: lastCtx', JSON.stringify(await page.evaluate(() => window.__lastCtx)), 'items', JSON.stringify(await items()));
  await page.keyboard.press('Escape');
  // 2 つの変更行を含む範囲
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 12 * 36 }));
  await sleep(500);
  await page.locator('[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]').first().click();
  await page.locator('[data-row-key="SKU-0035"] [data-ssg-col-key="updatedAt"]').first().click({ modifiers: ['Shift'] });
  await sleep(300);
  await rclick('[data-row-key="SKU-0020"] [data-ssg-col-key="unitPrice"]');
  console.log('range 2 changed rows, rclick unchanged inside:', JSON.stringify(await items()));
  await page.keyboard.press('Escape');
  await rclick('[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]');
  console.log('range 2 changed rows, rclick changed inside:', JSON.stringify(await items()));
  await browser.close();
})();
