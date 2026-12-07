const { chromium } = require('playwright');
async function run(ver, menu, how) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  await page.goto(`http://localhost:5783/min-${ver}/dist/index.html?menu=${menu}`);
  await page.waitForSelector('[role=row][data-row-key] [role=gridcell]');
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__min.grid().focusNewRow());
  await page.waitForTimeout(200);
  await page.keyboard.type('draft');
  await page.waitForTimeout(200);
  const st = () => page.evaluate(() => ({ n: window.__min.rows().length, last: window.__min.rows().slice(-1)[0].id + ':' + window.__min.rows().slice(-1)[0].name, entry: document.querySelector('.ssg-body-row--new[data-pane=center]')?.textContent ?? '(not rendered)', editor: document.querySelector('.ssg-cell-editor-input')?.value }));
  const s0 = await st();
  if (how === 'wheel') {
    const b = await page.evaluate(() => document.querySelector('[role=row][data-row-key="R20"] [data-ssg-col-key="name"]').getBoundingClientRect().toJSON());
    await page.mouse.move(b.x + 30, b.y + 10);
    await page.mouse.wheel(0, -200);
  } else if (how === 'scrollToRow') {
    await page.evaluate(() => window.__min.grid().scrollToRow(10, { align: 'center' }));
  }
  await page.waitForTimeout(500);
  const s1 = await st();
  await page.evaluate(() => window.__min.grid().scrollToBottom());
  await page.waitForTimeout(400);
  const s2 = await st();
  console.log(`[${ver} menu=${menu} ${how}] typed ${JSON.stringify(s0)}\n   after scroll ${JSON.stringify(s1)}\n   back to bottom ${JSON.stringify(s2)}`);
  await browser.close();
}
(async () => {
  for (const ver of ['old', 'new']) for (const how of ['wheel', 'scrollToRow']) await run(ver, 'true', how);
  await run('new', 'standard', 'wheel');
})();
