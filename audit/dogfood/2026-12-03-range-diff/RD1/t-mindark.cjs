const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 500, height: 460 }, deviceScaleFactor: 2 });
  const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  for (const t of ['dark', 'light']) {
    await page.goto(`http://localhost:5671/min/dark.html?theme=${t}`);
    await page.waitForSelector('.ssg-range-decoration-label');
    await page.waitForTimeout(500);
    const lab = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => { const s = getComputedStyle(l); return `${l.textContent}: ${s.color} on ${s.backgroundColor}`; }));
    console.log(t, lab.join(' | '));
    await page.screenshot({ path: `shots/min-${t}.png` });
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
