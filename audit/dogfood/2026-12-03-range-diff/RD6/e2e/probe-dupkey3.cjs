const { chromium } = require('playwright');
const { sleep, clickCell } = require('./lib.cjs');
const variant = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto('http://localhost:5676/?view=orders&diff=1' + (process.argv[3] || ''));
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  const mark = async (n) => console.log(variant, n, 'errors', errs.length, await page.evaluate(() => document.querySelector('.ssg-bar--bottom').innerText.replace(/\n/g, ' ').slice(0, 80)));
  if (variant !== 'noimport') { await page.click('[data-testid="import"]'); await sleep(600); await mark('import'); }
  if (variant === 'filter') {
    const input = page.locator('.ssg-bar--top input');
    await input.click(); await page.keyboard.type('渡辺精工'); await sleep(700); await mark('filter');
  }
  if (variant === 'newrow' || variant === 'noimport') {
    await page.click('[data-testid="next-cell"]'); await sleep(300);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('F2');
    await page.keyboard.type('新規'); await page.keyboard.press('Enter'); await sleep(400); await page.keyboard.press('Escape');
    await mark('newrow');
  }
  if (variant === 'partial') {
    await page.evaluate(() => window.__rd6.handles.orders.current.revertChanges(['J-00006', 'I-0009'])); await sleep(400); await mark('partial');
  }
  await page.evaluate(() => window.__rd6.handles.orders.current.revertChanges()); await sleep(600); await mark('revertAll');
  await page.evaluate(() => window.__rd6.handles.orders.current.undo()); await sleep(600); await mark('undo');
  await page.evaluate(() => window.__rd6.handles.orders.current.redo()); await sleep(600); await mark('redo');
  console.log(errs.slice(0, 2));
  await browser.close();
})();
