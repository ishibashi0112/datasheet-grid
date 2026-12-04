const { open } = require('./common');
(async () => {
  for (const touch of [false, true]) {
    const { browser, page } = await open('/', touch ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 390, height: 844 } });
    const s = await page.evaluate(() => [...document.querySelectorAll('.ssg-root button, .ssg-root [role=button]')].map((b) => { const r = b.getBoundingClientRect(); return `${(b.getAttribute('aria-label') || b.textContent).slice(0, 28)}=${Math.round(r.width)}x${Math.round(r.height)}`; }).filter((x, i, a) => a.indexOf(x) === i).join(' | '));
    const chip = await page.evaluate(() => { const c = document.querySelector('.ssg-bar-chip--diff'); const cs = getComputedStyle(c); const root = document.querySelector('.ssg-root').getBoundingClientRect(); const b = c.getBoundingClientRect(); return { right: Math.round(b.right), rootRight: Math.round(root.right), ws: cs.whiteSpace, ov: cs.overflow, to: cs.textOverflow, parentOv: getComputedStyle(c.parentElement).overflow, parentWrap: getComputedStyle(c.parentElement).flexWrap }; });
    console.log(touch ? 'TOUCH' : 'MOUSE', s, '\n chip', JSON.stringify(chip));
    await browser.close();
  }
})();
