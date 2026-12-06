const { open, shot } = require('./common.cjs');
(async () => {
  for (const [name, base] of [['solid', 'http://localhost:5685'], ['react', 'http://localhost:5695']]) {
    for (const [w, bar] of [[1280, 'default'], [560, 'default'], [1280, 'none'], [400, 'none']]) {
      const { browser, page } = await open(`${base}/?bar=${bar}&delay=200&savefail=0`, { viewport: { width: w, height: 600 }, dsf: 2 });
      await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__pg5.grid().setPage(9));
      await page.waitForTimeout(800);
      const pager = await page.locator('.ssg-pager').boundingBox();
      const root = await page.locator('.ssg-root').boundingBox();
      await shot(page, `t18-${name}-${bar}-${w}.png`, { clip: { x: root.x, y: pager.y - 12, width: root.width, height: Math.min(80, root.y + root.height - pager.y + 24) } });
      const html = await page.evaluate(() => document.querySelector('.ssg-pager').outerHTML.replace(/ data-[a-z-]+="[^"]*"/g, ''));
      require('fs').writeFileSync(require('path').join(__dirname, `../../t18-${name}-${bar}-${w}.html`), html);
      await browser.close();
    }
  }
})();
