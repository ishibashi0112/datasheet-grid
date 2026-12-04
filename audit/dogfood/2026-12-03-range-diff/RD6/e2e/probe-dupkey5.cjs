const { chromium } = require('playwright');
const path = require('path');
const { sleep } = require('./lib.cjs');
const variant = process.argv[2] || 'newrow';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  await page.goto('http://localhost:5676/?view=orders&diff=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  await page.click('[data-testid="import"]'); await sleep(600);
  if (variant === 'newrow') {
    await page.click('[data-testid="next-cell"]'); await sleep(300);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('F2');
    await page.keyboard.type('新規'); await page.keyboard.press('Enter'); await sleep(400); await page.keyboard.press('Escape');
  } else {
    const input = page.locator('.ssg-bar--top input');
    await input.click(); await page.keyboard.type('渡辺精工'); await sleep(700);
  }
  await page.evaluate(() => window.__rd6.handles.orders.current.revertChanges()); await sleep(800);
  if (variant !== 'newrow') { await page.evaluate(() => window.__rd6.handles.orders.current.scrollToBottom()); await sleep(600); }
  const dom = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => ({ key: r.getAttribute('data-row-key'), idx: r.getAttribute('data-row-index'), aria: r.getAttribute('aria-rowindex'), t: r.style.transform, vis: getComputedStyle(r).visibility, disp: getComputedStyle(r).display, text: r.textContent.slice(0, 40) })).filter((x) => x.key === 'J-00001' || x.key === 'J-00300' || x.key === 'J-00299'));
  console.log(variant, JSON.stringify(dom, null, 0));
  await page.screenshot({ path: path.join(__dirname, '..', 'out', `dupkey-${variant}-2.png`) });
  // スクロールして使い直されるか
  await page.evaluate(() => window.__rd6.handles.orders.current.scrollToTop()); await sleep(500);
  await page.evaluate(() => window.__rd6.handles.orders.current.scrollToBottom()); await sleep(500);
  const dom2 = await page.evaluate(() => { const keys = [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => r.getAttribute('data-row-key')); return { n: keys.length, j1: keys.filter((k) => k === 'J-00001').length }; });
  console.log('after scroll', JSON.stringify(dom2));
  await browser.close();
})();
