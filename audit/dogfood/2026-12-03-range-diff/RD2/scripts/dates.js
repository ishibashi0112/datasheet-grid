const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  const logs = []; p.on('console', (m) => logs.push(m.text())); p.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await p.goto('http://localhost:3672/trap/dates', { waitUntil: 'networkidle' });
  await p.waitForSelector('.ssg-root'); await p.waitForTimeout(800);
  console.log(await p.textContent('[data-testid=types]'));
  console.log('chip:', await p.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent), 'unsaved cells in DOM:', await p.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => c.getAttribute('data-ssg-col-key')).join(',')));
  console.log('desc of first date cell:', await p.evaluate(() => document.querySelector('.ssg-body-cell--unsaved[data-ssg-col-key=updatedAt]')?.getAttribute('aria-description')));
  await p.screenshot({ path: '../shots/trap-dates.png' });
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await b.close();
})();
