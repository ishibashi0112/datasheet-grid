const L = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page } = await L.setup(process.argv[2] || '');
  await page.addScriptTag({ content: fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [process.cwd()] }), 'utf8') });
  await L.clickCell(page, 'H-000003', 'staff');
  await page.keyboard.press('Shift+ArrowDown');
  console.log('active after shift+down', JSON.stringify(await page.evaluate(() => window.__mn5.grid.getActiveCell())));
  if (process.argv[3] === 'dark') { await page.getByRole('button', { name: 'ダーク' }).click(); await page.waitForTimeout(300); await L.clickCell(page, 'H-000003', 'staff'); }
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  const det = await page.evaluate(async () => { const r = await axe.run(document.querySelector('.ssg-menu-panel'), { runOnly: ['color-contrast'] }); return r.violations.flatMap((v) => v.nodes.map((n) => ({ html: n.html.slice(0, 90), msg: n.any[0]?.message?.slice(0, 160) }))); });
  console.log('menu', JSON.stringify(det, null, 1));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  const det2 = await page.evaluate(async () => { const r = await axe.run(document.querySelector('[role="dialog"]'), { runOnly: ['color-contrast'] }); return r.violations.flatMap((v) => v.nodes.map((n) => ({ html: n.html.slice(0, 90), msg: n.any[0]?.message?.slice(0, 160) }))); });
  console.log('dialog', JSON.stringify(det2, null, 1));
  await browser.close();
})();
