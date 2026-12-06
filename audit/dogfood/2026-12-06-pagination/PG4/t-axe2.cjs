// 1 ページに 2 つのページ送り(ダイアログを非モーダルで開く)→ landmark-unique
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('http://localhost:5684/');
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('dialog').show());
  await page.waitForTimeout(500);
  await page.addScriptTag({ path: path.join(__dirname, 'node_modules/axe-core/axe.min.js') });
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: ['best-practice', 'wcag2a', 'wcag2aa'] });
    return res.violations.map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  });
  console.log(r.join('\n'));
  console.log('navs:', await page.evaluate(() => [...document.querySelectorAll('nav')].map((n) => n.getAttribute('aria-label'))));
  await browser.close();
})();
