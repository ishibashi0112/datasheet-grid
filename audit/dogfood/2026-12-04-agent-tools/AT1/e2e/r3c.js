const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 500 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3681/repro', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__agentTools && window.__grid);
  const cdp = await ctx.newCDPSession(page);
  // ページを隠す(CDP の Emulation で visibility を hidden に)
  let how = '';
  try { await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false }); } catch (e) {}
  try { await cdp.send('Page.setWebLifecycleState', { state: 'active' }); } catch (e) {}
  // 別の手: 新しいタブを前に出す(ヘッドレスでも hidden になる版がある)
  const p2 = await ctx.newPage(); await p2.goto('about:blank'); await p2.bringToFront();
  await page.waitForTimeout(300);
  how = await page.evaluate(() => document.visibilityState);
  console.log('visibility after new tab front:', how);
  // CDP: Target.activateTarget で p2 を前に
  const bcdp = await browser.newBrowserCDPSession();
  const { targetInfos } = await bcdp.send('Target.getTargets');
  const t2 = targetInfos.find((t) => t.url === 'about:blank' && t.type === 'page');
  if (t2) await bcdp.send('Target.activateTarget', { targetId: t2.targetId });
  await page.waitForTimeout(300);
  console.log('visibility after activateTarget:', await page.evaluate(() => document.visibilityState));
  await browser.close();
})();
