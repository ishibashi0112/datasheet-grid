const { open } = require('./common');
(async () => {
  for (const w of [390, 360]) for (const lang of ['ja', 'en']) {
    const { browser, page } = await open(`/?lang=${lang}`, { viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true });
    const r = await page.evaluate(() => { const c = document.querySelector('.ssg-bar-chip--diff'); const root = document.querySelector('.ssg-root').getBoundingClientRect(); const b = c.getBoundingClientRect(); return { text: c.textContent, chipRight: Math.round(b.right), rootRight: Math.round(root.right), clipped: Math.round(b.right - root.right + 1) }; });
    console.log(w, lang, JSON.stringify(r));
    await browser.close();
  }
})();
