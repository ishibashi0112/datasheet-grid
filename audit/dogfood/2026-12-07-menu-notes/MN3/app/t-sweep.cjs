const { open, rclick, menuItems, closeMenu } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('rows=20000&failRate=0');
  const toggles = ['pagination', 'rowGroup', 'tree', 'newRow', 'span', 'headerFilters', 'track', 'diff', 'pinned', 'readOnly', 'loading', 'customItems'];
  const res = [];
  const poke = async (label) => {
    const k = await page.evaluate(() => { const g = window.__mn3.grid(); const r = g.getVisibleRowRange(); for (let i = r.startIndex + 1; i < r.endIndex; i++) { const k = g.getRowKey(i); if (k && document.querySelector(`[role=row][data-row-key="${k}"] [data-ssg-col-key="person"]`)) return k; } return null; });
    if (!k) { res.push(`${label}: no data row visible`); return; }
    await rclick(page, k, 'person');
    const m = await menuItems(page);
    res.push(`${label}: ${m.items ? m.items.filter((t) => t !== '---').length + ' items' : 'no menu'}${m.items ? ' | ' + m.items.filter((t) => t.startsWith('(x)')).join(',') : ''}`);
    await closeMenu(page);
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  };
  for (const t of toggles) {
    const n0 = logs.length;
    await page.click(`[data-toggle="${t}"]`);
    await page.waitForTimeout(800);
    await poke(`${t} on`);
    await page.click(`[data-toggle="${t}"]`);
    await page.waitForTimeout(600);
    const newLogs = logs.slice(n0).filter((l) => !/vite|DevTools/.test(l));
    if (newLogs.length) res.push(`  console during ${t}: ${newLogs.join(' || ').slice(0, 1500)}`);
  }
  // 一度に多く
  const n0 = logs.length;
  for (const t of ['pagination', 'newRow', 'span', 'headerFilters', 'track', 'pinned', 'customItems']) { await page.click(`[data-toggle="${t}"]`); await page.waitForTimeout(400); }
  await page.waitForTimeout(800);
  await poke('many on');
  await page.screenshot({ path: 'shots/many-on.png' });
  res.push(`  console during many: ${logs.slice(n0).filter((l) => !/vite|DevTools/.test(l)).join(' || ').slice(0, 2000)}`);
  console.log(res.join('\n'));
  await browser.close();
})();
