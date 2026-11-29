const { open, BASE } = require('./lib.cjs');
(async () => {
  const tag = process.argv[2] || 'dev';
  for (const path of ['/employees', '/employees/ssr-pinned']) {
    const name = path.replace(/\//g, '_');
    const { browser, page, logs } = await open({ viewport: { width: 390, height: 844 }, context: { hasTouch: true, isMobile: true } });
    await page.goto(BASE + path);
    await page.waitForSelector('.ssg-col-group-cell');
    await page.waitForTimeout(1200);
    const dump = () => page.evaluate(() => {
      const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
      return [...document.querySelectorAll('.ssg-col-group-cell')].map((el) => {
        const r = el.getBoundingClientRect();
        const lab = el.querySelector('.ssg-col-group-label');
        const lr = lab ? lab.getBoundingClientRect() : null;
        return `${el.getAttribute('data-ssg-col-group')} cell[${Math.round(r.x)}..${Math.round(r.right)}] label[${lr ? Math.round(lr.x) + '..' + Math.round(lr.right) : '-'}] vis[${Math.round(sc.x)}..${Math.round(sc.right)}]`;
      });
    });
    console.log(path, 'initial', JSON.stringify(await dump(), null, 0));
    await page.screenshot({ path: `shots/08-${tag}${name}-390.png` });
    // 横に少しずつスクロール(scrollLeft で。タッチの代わり)
    for (const left of [200, 500, 900]) {
      await page.evaluate((l) => { document.querySelector('.ssg-scroll-container').scrollLeft = l; }, left);
      await page.waitForTimeout(400);
      console.log(path, 'left', left, JSON.stringify(await dump(), null, 0));
      await page.screenshot({ path: `shots/08-${tag}${name}-390-left${left}.png`, clip: { x: 0, y: 0, width: 390, height: 420 } });
    }
    // グループの見出しをタップ
    await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollLeft = 0; });
    await page.waitForTimeout(300);
    const t = await page.locator('.ssg-col-group-cell[data-ssg-col-group="basic"]').first().boundingBox();
    await page.touchscreen.tap(t.x + Math.min(40, t.width / 2), t.y + t.height / 2);
    await page.waitForTimeout(400);
    console.log(path, 'after tap bar:', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((e) => e.textContent).join(' | ')));
    console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
    await browser.close();
  }
})();
