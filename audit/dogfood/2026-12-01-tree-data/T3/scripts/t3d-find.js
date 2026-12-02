const L = require('./lib');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  await L.openWbs(page);
  await page.evaluate(() => window.__wbsGrid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__treeEvents = []; });
  await L.clickCell(page, 'T-0001', 'code');
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(200);
  for (const ch of 'walkthrough') { await page.keyboard.type(ch); await page.waitForTimeout(60); }
  await page.waitForTimeout(800);
  console.log('after typing: events', JSON.stringify(await page.evaluate(() => window.__treeEvents)), 'bar', await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent), 'active', JSON.stringify(await L.activeInfo(page)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  console.log('after Enter: events', JSON.stringify(await page.evaluate(() => window.__treeEvents)), 'bar', await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent), 'active', JSON.stringify(await L.activeInfo(page)));
  const st = await L.gridState(page);
  const all = (await L.serverTasks());
  const parents = new Set(all.map((t) => t.parentId).filter(Boolean));
  const open = [...parents].filter((p) => !st.closedTreeRows.includes(p));
  console.log('open rows now:', open.join(','));
  await page.keyboard.press('Shift+Enter');
  await page.waitForTimeout(600);
  console.log('after Shift+Enter: active', JSON.stringify(await L.activeInfo(page)), 'bar', await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent));
  // Prefix typing: 'w' first char matched things?
  console.log(logs.join('\n'));
  await browser.close();
})();
