const path = require('path');
const { chromium } = require('playwright');
(async () => {
  for (const [label, dist] of [['cand', null], ['v115', path.resolve(__dirname, '../../app115/dist')], ['cand-span', null]]) {
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    if (dist) {
      const fs = require('fs');
      await context.route('http://localhost:5761/**', (route) => { const u = new URL(route.request().url()); let f = path.join(dist, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html'); route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); });
    }
    const page = await context.newPage();
    await page.goto('http://localhost:5761/' + (label === 'cand-span' ? '' : '?nospan=1'));
    // 行が出た瞬間からの enter の印を 1.5 秒見る
    const seen = await page.evaluate(() => new Promise((res) => {
      const out = { enterSeen: 0, firstRowsAt: null, samples: [] };
      const t0 = performance.now();
      const tick = () => {
        const rows = document.querySelectorAll('.ssg-body-row[data-row-key]');
        const enter = document.querySelectorAll('.ssg-body-row--enter');
        if (rows.length && out.firstRowsAt === null) out.firstRowsAt = Math.round(performance.now() - t0);
        if (enter.length) out.enterSeen = Math.max(out.enterSeen, enter.length);
        if (rows.length && out.samples.length < 5) out.samples.push(`${Math.round(performance.now() - t0)}ms rows=${rows.length} enter=${enter.length} op=${rows[0] && getComputedStyle(rows[0]).opacity}`);
        if (performance.now() - t0 < 2500) requestAnimationFrame(tick); else res(out);
      };
      tick();
    }));
    console.log(label, JSON.stringify(seen));
    await browser.close();
  }
})();
