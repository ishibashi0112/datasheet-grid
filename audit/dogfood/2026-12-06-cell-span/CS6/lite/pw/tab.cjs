const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  await page.goto('http://127.0.0.1:5766/');
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'ページ 2', exact: true }).click();
  const b = await page.locator('.ssg-body-row[data-row-key="s14"] [data-ssg-col-key="warehouse"]').first().boundingBox();
  await page.mouse.click(b.x + 30, b.y + 10);
  const info = async () => page.evaluate(() => ({ active: window.__grid.getActiveCell(), focus: document.activeElement.tagName + '.' + document.activeElement.className + '[' + (document.activeElement.getAttribute('aria-label') || '') + ']' }));
  const r = [];
  r.push(['click', await info()]);
  for (const k of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) { await page.keyboard.press(k); await page.waitForTimeout(100); r.push([k, await info()]); }
  // 横の結合の中の隠れた列の所を elementFromPoint で
  const t = await page.locator('.ssg-body-row[data-row-key="s14"] [data-ssg-col-key="time"]').first().boundingBox();
  r.push(['hit-in-colspan', await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key') + ' w=' + e.closest('[data-ssg-col-key]')?.getBoundingClientRect().width; }, [t.x + t.width * 0.7, t.y + 10])]);
  // 普通の行の最後の列で Tab
  const n = await page.locator('.ssg-body-row[data-row-key="s13"] [data-ssg-col-key="note"]').first().boundingBox();
  await page.mouse.click(n.x + 30, n.y + 10);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  r.push(['s13 note Tab', await info()]);
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
