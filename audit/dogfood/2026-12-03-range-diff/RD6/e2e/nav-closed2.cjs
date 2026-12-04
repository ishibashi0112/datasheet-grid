const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, reducedMotion: 'reduce' });
  const logs = [];
  attachLogs(page, logs);
  await page.goto('http://localhost:5676/?view=group&diff=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(800);
  await page.evaluate(() => window.__rd6.handles.group.current.collapseAllGroups());
  await sleep(300);
  const btn = await page.locator('.ssg-bar-diff-nav-btn').evaluateAll((els) => els.map((e) => ({ disabled: e.disabled, aria: e.getAttribute('aria-disabled') })));
  const headers = await page.evaluate(() => [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].map((r) => ({ cls: r.className, h: r.querySelector('.ssg-row-header-cell')?.className })));
  await page.screenshot({ path: path.join(__dirname, '..', 'out', 'combos', 'group-collapsed.png') });
  console.log('group collapsed', JSON.stringify({ btn, headers }));
  await page.goto('http://localhost:5676/?view=tree&diff=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(800);
  const th = await page.evaluate(() => [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].map((r) => `${r.getAttribute('data-row-key')}: ${r.className.replace(/ssg-body-row/g, '~')} / ${r.querySelector('.ssg-row-header-cell')?.className.replace(/ssg-row-header-cell/g, '~')}`));
  console.log('tree headers', JSON.stringify(th, null, 0));
  await page.screenshot({ path: path.join(__dirname, '..', 'out', 'combos', 'tree-closed.png') });
  for (const v of ['tree', 'group', 'labels']) {
    await page.goto(`http://localhost:5676/?view=${v}&diff=1&only=1`);
    await page.waitForSelector('.ssg-root');
    await sleep(1000);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => (r.getAttribute('data-row-key') ?? '(帯)') + (r.className.includes('added') ? '+' : '') + (r.className.includes('unsaved') ? '*' : '') + ' ' + r.innerText.replace(/\n/g, '|').slice(0, 30)));
    const bar = await page.locator('.ssg-bar--bottom').innerText();
    console.log(v, 'changedOnly', JSON.stringify(rows), bar.replace(/\n/g, ' '));
    await page.screenshot({ path: path.join(__dirname, '..', 'out', 'combos', `${v}-only.png`) });
  }
  console.log(JSON.stringify(logs.filter((l) => !l.text.includes('showRemoved'))));
  await browser.close();
})();
