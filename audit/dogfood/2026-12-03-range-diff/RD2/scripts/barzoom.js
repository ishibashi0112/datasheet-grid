const { open } = require('./common');
(async () => {
  for (const lang of ['ja', 'en']) {
    const { browser, page } = await open(`/?lang=${lang}`, { deviceScaleFactor: 2 });
    const b = await page.locator('.ssg-bar-chip--diff').boundingBox();
    await page.screenshot({ path: `../shots/bar-${lang}.png`, clip: { x: b.x - 4, y: b.y - 4, width: b.width + 70, height: b.height + 8 } });
    console.log(lang, await page.evaluate(() => { const p = document.querySelector('.ssg-bar-diff-part[data-kind=removed]'); const s = p.querySelector('.ssg-bar-diff-sep'); return { partDisplay: getComputedStyle(p).display, sepWidth: s.getBoundingClientRect().width, sepText: JSON.stringify(s.textContent), before: getComputedStyle(p.querySelector('.ssg-bar-diff-count'), '::before').content }; }));
    await browser.close();
  }
})();
