const { open } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page } = await open('/');
  const items = () => page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
  const rclick = async (sel) => { await page.evaluate(() => { window.__lastCtx = null; }); const b = await page.locator(sel).first().boundingBox(); await page.mouse.move(b.x + 20, b.y + 10); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' }); await sleep(500); };
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 12 * 36 }));
  await sleep(500);
  const a = await page.locator('[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]').first().boundingBox();
  const z = await page.locator('[data-row-key="SKU-0024"] [data-ssg-col-key="updatedAt"]').first().boundingBox();
  await page.mouse.click(a.x + 10, a.y + 10);
  await page.keyboard.down('Shift'); await page.mouse.click(z.x + 10, z.y + 10); await page.keyboard.up('Shift');
  await sleep(300);
  console.log('selection', JSON.stringify(await page.evaluate(() => window.__rd2.grid().getSelection?.() ?? null)));
  await rclick('[data-row-key="SKU-0020"] [data-ssg-col-key="unitPrice"]');
  console.log('A unchanged inside:', JSON.stringify(await items()), JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await page.keyboard.press('Escape'); await sleep(200);
  await rclick('[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]');
  console.log('B changed inside:', JSON.stringify(await items()), JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await page.keyboard.press('Escape'); await sleep(200);
  // 同じことを「前の保存と比べる」で
  await page.selectOption('[data-testid=mode]', 'saved'); await sleep(300);
  for (const k of ['SKU-0016', 'SKU-0020']) { await page.locator(`[data-row-key="${k}"] [data-ssg-col-key="qty"]`).first().click(); await page.keyboard.type('11'); await page.keyboard.press('Enter'); await sleep(150); }
  await page.mouse.click(a.x + 10, a.y + 10);
  await page.keyboard.down('Shift'); await page.mouse.click(z.x + 10, z.y + 10); await page.keyboard.up('Shift');
  await sleep(300);
  await rclick('[data-row-key="SKU-0018"] [data-ssg-col-key="unitPrice"]');
  console.log('C saved-mode unchanged inside:', JSON.stringify(await items()), JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await page.keyboard.press('Escape'); await sleep(200);
  await rclick('[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]');
  console.log('D saved-mode changed inside:', JSON.stringify(await items()), JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await browser.close();
})();
