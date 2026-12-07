const { open, field } = require('./lib.cjs');
const align = (page) => page.evaluate(() => {
  const out = [];
  for (const f of document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')) {
    const key = f.getAttribute('data-ssg-header-filter-key');
    const h = document.querySelector(`.ssg-header-cell[data-ssg-col-key="${key}"]`);
    const fr = f.getBoundingClientRect(), hr = h?.getBoundingClientRect();
    out.push(`${key}:${Math.round(fr.x)}/${Math.round(fr.width)}${hr && (Math.round(hr.x) !== Math.round(fr.x) || Math.round(hr.width) !== Math.round(fr.width)) ? ' MISMATCH header ' + Math.round(hr.x) + '/' + Math.round(hr.width) : ''}`);
  }
  return out.join(' ');
});
(async () => {
  const { browser, page, logs } = await open('/orders?pin=amount');
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  console.log('pinned right amount:', await align(page));
  await page.screenshot({ path: 'shots/28-pin-right.png', clip: { x: 0, y: 160, width: 1280, height: 140 } });
  // resize Customer column: drag its right border
  const h = page.locator('.ssg-header-cell[data-ssg-col-key="customer"]');
  const hb = await h.boundingBox();
  await page.mouse.move(hb.x + hb.width - 2, hb.y + hb.height / 2);
  await page.waitForTimeout(200);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width + 60, hb.y + hb.height / 2, { steps: 8 });
  await page.waitForTimeout(100);
  console.log('during resize:', await align(page));
  await page.mouse.up();
  await page.waitForTimeout(300);
  console.log('after resize:', await align(page), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getState().columnWidths)));
  // hide "region" via tool panel Columns tab
  await page.evaluate(() => window.__hf2.grid.openFilterManager());
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Columns' }).click().catch(async () => { await page.getByText('Columns', { exact: true }).last().click(); });
  await page.waitForTimeout(400);
  const panelText = await page.evaluate(() => document.querySelector('.ssg-toolpanel')?.innerText.replace(/\n+/g, ' | '));
  console.log('tool panel columns:', panelText?.slice(0, 300));
  const regionToggle = page.locator('.ssg-toolpanel').getByText('Region', { exact: true }).first();
  await page.locator('.ssg-chooser-row').filter({ hasText: 'Region' }).locator('.ssg-chooser-toggle').click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('after hiding region:', await align(page));
  // ArrowUp into pinned-right amount field from grid row 1
  const ab = await field(page, 'amount').boundingBox();
  await page.mouse.click(ab.x + 20, ab.y + ab.height + 18);
  await page.keyboard.press('ArrowUp');
  console.log('ArrowUp in pinned right col → focus:', await page.evaluate(() => document.activeElement.getAttribute('aria-label')));
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab from amount (pinned right) → focus:', await page.evaluate(() => document.activeElement.getAttribute('aria-label')));
  await page.keyboard.press('Tab');
  console.log('Tab back → focus:', await page.evaluate(() => document.activeElement.getAttribute('aria-label')));
  await page.keyboard.press('Tab');
  console.log('Tab (from last=amount pinned right) → focus:', await page.evaluate(() => document.activeElement.className), JSON.stringify(await page.evaluate(() => window.__hf2.grid.getActiveCell())));
  // scroll horizontally to the far right, then ArrowUp from a center column
  await page.evaluate(() => window.__hf2.grid.scrollTo?.({ left: 10000 }));
  await page.screenshot({ path: 'shots/28-end.png', clip: { x: 0, y: 160, width: 1280, height: 140 } });
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n'));
  await browser.close();
})();
