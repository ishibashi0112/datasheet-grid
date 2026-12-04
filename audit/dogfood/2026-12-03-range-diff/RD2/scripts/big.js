const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 700 } });
  const logs = []; p.on('console', (m) => logs.push(m.text())); p.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await p.addInitScript(() => {
    window.__bar = [];
    const tick = () => { const t = document.querySelector('.ssg-bar-chip--diff')?.textContent ?? null; const nav = [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((x) => x.disabled).join(); const last = window.__bar[window.__bar.length - 1]; if (!last || last.t !== t || last.nav !== nav) window.__bar.push({ at: Math.round(performance.now()), t, nav }); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await p.goto('http://localhost:3672/trap/big', { waitUntil: 'networkidle' });
  await p.waitForTimeout(4000);
  console.log(JSON.stringify(await p.evaluate(() => window.__bar)));
  await p.evaluate(() => (window.__bar.length = 0));
  await p.click('[data-testid=replace]');
  await p.waitForTimeout(4000);
  console.log('after replace:', JSON.stringify(await p.evaluate(() => window.__bar)));
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await b.close();
})();
