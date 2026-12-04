const { chromium } = require('playwright');
const path = require('path');
const { sleep } = require('./lib.cjs');
const variant = process.argv[2] || 'newrow';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const errs = [];
  page.on('console', async (m) => { if (m.type() === 'error') { const args = await Promise.all(m.args().map((a) => a.jsonValue().catch(() => '?'))); errs.push(args.map((a) => String(a).slice(0, 400)).join(' || ')); } });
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
  const before = await page.evaluate(() => window.__rd6.handles.orders.current.getVisibleRowRange());
  await page.evaluate(() => window.__rd6.handles.orders.current.revertChanges()); await sleep(800);
  const dom = await page.evaluate(() => {
    const out = {};
    for (const pane of ['left', 'center', 'right']) {
      const keys = [...document.querySelectorAll(`[data-pane="${pane}"].ssg-body-row`)].map((r) => r.getAttribute('data-row-key'));
      const c = {};
      keys.forEach((k) => (c[k] = (c[k] || 0) + 1));
      out[pane] = { n: keys.length, dups: Object.entries(c).filter(([, n]) => n > 1), first: keys.slice(0, 5), last: keys.slice(-5) };
    }
    out.removedRows = [...document.querySelectorAll('.ssg-body-row--removed')].length;
    out.visible = window.__rd6.handles.orders.current.getVisibleRowRange();
    return out;
  });
  console.log(variant, JSON.stringify({ before, dom }, null, 1));
  console.log(errs.slice(0, 1));
  await page.screenshot({ path: path.join(__dirname, '..', 'out', `dupkey-${variant}.png`) });
  await browser.close();
})();
