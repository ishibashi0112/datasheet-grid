// 読み上げのツリー(ariaSnapshot): 読み込み中の骨組みの行・ページ送り
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current);
  await page.waitForTimeout(300);
  const grid = page.locator('.app > .grid-wrap');
  const snap1 = await grid.ariaSnapshot();
  console.log('=== loading\n' + snap1.split('\n').slice(0, 40).join('\n'));
  // AX ツリー(CDP)で骨組みの行が出ていないか
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const roles = {};
  for (const n of nodes) {
    if (n.ignored) continue;
    const r = n.role?.value;
    roles[r] = (roles[r] || 0) + 1;
  }
  console.log('AX roles while loading:', JSON.stringify(roles));
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(1000);
  const snap2 = await grid.ariaSnapshot();
  const lines = snap2.split('\n');
  console.log('=== loaded (pager part)\n' + lines.filter((l, i) => i < 6 || /navigation|ページ|button|combobox|表示件数|行$/.test(l)).slice(0, 60).join('\n'));
  // 読み込み直し
  await page.locator('.actions button', { hasText: '再読み込み' }).click();
  await page.waitForTimeout(300);
  const snap3 = await grid.ariaSnapshot();
  console.log('=== reloading (first lines)\n' + snap3.split('\n').slice(0, 12).join('\n'));
  await browser.close();
})();
