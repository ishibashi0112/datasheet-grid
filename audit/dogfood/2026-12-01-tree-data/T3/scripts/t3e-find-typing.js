const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch();
  for (const q of ['security review', 'sign-off', 'Refine Login']) {
    await L.resetServer();
    await L.openWbs(page);
    await page.evaluate(() => window.__wbsGrid.collapseAllTreeRows());
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__treeEvents = []; });
    await L.clickCell(page, 'T-0001', 'code');
    await page.keyboard.press('Control+f');
    await page.waitForTimeout(200);
    for (const ch of q) { await page.keyboard.type(ch); await page.waitForTimeout(80); }
    await page.waitForTimeout(800);
    const ev = await page.evaluate(() => window.__treeEvents);
    const a = await L.activeInfo(page);
    const all = await L.serverTasks();
    const m = new Map(all.map((t) => [t.id, t]));
    const anc = (k) => { const r = []; let t = m.get(k); while (t.parentId) { r.push(t.parentId); t = m.get(t.parentId); } return r; };
    const need = anc(a.key);
    const extra = ev.map((e) => e.split(':')[1]).filter((k) => !need.includes(k));
    console.log(`typed "${q}" char by char: active=${a.key} opened=${ev.length} needed=${need.length} extraOpened=${extra.length} [${extra.slice(0, 10).join(',')}]`);
    // same with fill (paste-like)
    await page.keyboard.press('Escape');
    await L.resetServer();
    await L.openWbs(page);
    await page.evaluate(() => window.__wbsGrid.collapseAllTreeRows());
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__treeEvents = []; });
    await L.clickCell(page, 'T-0001', 'code');
    await page.keyboard.press('Control+f');
    await page.waitForTimeout(200);
    await page.evaluate((q) => navigator.clipboard ? null : null, q);
    await page.locator('.ssg-find-bar input').fill(q);
    await page.waitForTimeout(800);
    const ev2 = await page.evaluate(() => window.__treeEvents);
    console.log(`   filled at once: opened=${ev2.length} [${ev2.join(',')}]`);
    await page.keyboard.press('Escape');
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
