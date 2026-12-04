const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ colorScheme: 'dark', viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  const logs = []; p.on('console', (m) => logs.push(m.type() + ' ' + m.text())); p.on('pageerror', (e) => logs.push('ERR ' + e.message));
  await p.route('**/_next/static/chunks/**', async (route) => { await new Promise((r) => setTimeout(r, 1500)); route.continue(); });
  await p.goto('http://localhost:3672/', { waitUntil: 'commit' });
  await p.waitForSelector('.ssg-root');
  const pre = await p.evaluate(() => ({ html: document.documentElement.className, bg: getComputedStyle(document.querySelector('.ssg-root')).backgroundColor, cell: getComputedStyle(document.querySelector('.ssg-body-cell') ?? document.body).backgroundColor }));
  await p.screenshot({ path: '../shots/darkload-pre.png' });
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(800);
  const post = await p.evaluate(() => ({ html: document.documentElement.className, bg: getComputedStyle(document.querySelector('.ssg-root')).backgroundColor }));
  console.log('before hydration', JSON.stringify(pre), 'after', JSON.stringify(post));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await b.close();
})();
