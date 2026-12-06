const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:3762/repro');
  await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(800);
  const row7 = () => page.evaluate(() => { const els = [...document.querySelectorAll('[data-row-key="7"] [data-ssg-col-key]')]; return els.map((e) => `${e.getAttribute('data-ssg-col-key')}${e.getAttribute('aria-colspan') ? 'x' + e.getAttribute('aria-colspan') : ''}=${e.textContent}`).join(' '); });
  console.log('before', await row7());
  const ok = await page.evaluate(() => window.__repro.startEditing(6, 4));
  await page.waitForTimeout(200);
  console.log('startEditing(6, c)', ok, await page.evaluate(() => document.activeElement.value));
  await page.screenshot({ path: 'shots/61-repro-startEditing-hidden.png' });
  await page.keyboard.press('Control+a'); await page.keyboard.type('NEW'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  console.log('after commit', await row7());
  console.log('changes', JSON.stringify(await page.evaluate(() => window.__reproChanges?.map((c) => c.map((r) => JSON.stringify(r))))));
  // F2 だけ(何も変えずに Enter)
  await page.evaluate(() => { window.__reproChanges = []; window.__repro.startEditing(6, 3); });
  await page.waitForTimeout(200);
  console.log('startEditing(6, b) value', await page.evaluate(() => document.activeElement.value));
  await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  console.log('after Enter w/o change', await row7());
  console.log('changes', JSON.stringify(await page.evaluate(() => window.__reproChanges?.map((c) => c.map((r) => JSON.stringify(r))))));
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
