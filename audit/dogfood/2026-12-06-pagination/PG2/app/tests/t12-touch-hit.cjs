const { open, BASE } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(BASE + '/?page=3');
  await page.waitForTimeout(2000);
  const r = await page.evaluate(() => {
    const b = document.querySelector('.ssg-pager-button--next');
    const cs = (p) => { const s = getComputedStyle(b, p); return { content: s.content, position: s.position, inset: s.inset, w: s.width, h: s.height }; };
    const icon = document.querySelector('.ssg-icon-btn');
    const ci = getComputedStyle(icon, '::before');
    return { before: cs('::before'), after: cs('::after'), iconBefore: { content: ci.content, inset: ci.inset, position: ci.position } };
  });
  console.log(JSON.stringify(r));
  const box = await page.locator('.ssg-pager-button--next').boundingBox();
  // tap 9px above the top edge-ish center (outside 22px box), 10px to the right
  for (const [dx, dy, label] of [[0, -12, 'above 12px'], [14, 0, 'right 14px'], [0, 0, 'center']]) {
    const before = await page.evaluate(() => window.__grid.getPageInfo().page);
    await page.touchscreen.tap(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.__grid.getPageInfo().page);
    const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy });
    console.log(label, before, '->', after, 'elementFromPoint:', hit);
  }
  await browser.close();
})();
