const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage();
  await page.goto('http://localhost:3762/repro');
  await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(800);
  const row7 = () => page.evaluate(() => [...document.querySelectorAll('[data-row-key="7"] [data-ssg-col-key]')].map((e) => `${e.getAttribute('data-ssg-col-key')}${e.getAttribute('aria-colspan') ? 'x' + e.getAttribute('aria-colspan') : ''}=${e.textContent}`).join(' '));
  for (const [label, act] of [['Enter', async () => page.keyboard.press('Enter')], ['Tab', async () => page.keyboard.press('Tab')], ['blur(click elsewhere)', async () => page.mouse.click(850, 650)]]) {
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(600);
    await page.evaluate(() => { window.__reproChanges = []; window.__repro.startEditing(6, 4); });
    await page.waitForTimeout(200);
    const v = await page.evaluate(() => document.activeElement.value);
    await act(); await page.waitForTimeout(250);
    console.log(`${label}: editor showed "${v}" → row7: ${await row7()} changes=${JSON.stringify(await page.evaluate(() => window.__reproChanges.map((c) => c.map((r) => r.id + ':a=' + r.a + ',c=' + r.c))))}`);
  }
  await browser.close();
})();
