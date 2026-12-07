// On a 390px viewport: Tab through fields; is the focused field scrolled into view, and do header / body stay in sync?
const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders', { viewport: { width: 390, height: 844 }, touch: true, mobile: true });
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  const info = () => page.evaluate(() => {
    const a = document.activeElement;
    const cell = a?.closest('[data-ssg-header-filter-key]');
    const root = document.querySelector('.ssg-root').getBoundingClientRect();
    const r = cell?.getBoundingClientRect();
    const key = cell?.getAttribute('data-ssg-header-filter-key');
    const hdr = key && document.querySelector(`.ssg-header-cell[data-ssg-col-key="${key}"]`)?.getBoundingClientRect();
    const bodyCell = key && document.querySelector(`.ssg-body-cell[data-col-key="${key}"]`)?.getBoundingClientRect();
    return { key, cellX: r && Math.round(r.x), cellR: r && Math.round(r.right), rootR: Math.round(root.right), visible: r ? r.x >= root.x - 1 && r.right <= root.right + 1 : null, hdrX: hdr && Math.round(hdr.x), bodyX: bodyCell && Math.round(bodyCell.x), scroll: window.__hf2.grid.getScrollPosition?.() };
  });
  await field(page, 'orderNo').locator('input').tap();
  console.log('start', JSON.stringify(await info()));
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    console.log('Tab', i, JSON.stringify(await info()), 'active', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())));
    if (i === 4) await page.screenshot({ path: 'shots/30-narrow-tab-note.png' });
  }
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(250);
    console.log('Shift+Tab', i, JSON.stringify(await info()));
  }
  // ArrowUp from the grid on the note column after scrolling right
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  console.log('ArrowDown', JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getScrollPosition?.())));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
