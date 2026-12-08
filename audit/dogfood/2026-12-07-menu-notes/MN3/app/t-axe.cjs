const fs = require('fs');
const { open, click, rclick, rowHeaderBox } = require('./lib.cjs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
async function axe(page, include) {
  await page.evaluate(axeSrc);
  return page.evaluate(async (include) => {
    const r = await window.axe.run(include ? { include: [include] } : document, { resultTypes: ['violations'] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + n.failureSummary.split('\n').slice(0, 2).join(' / ')) }));
  }, include);
}
(async () => {
  const { browser, page } = await open('rows=2000&failRate=0');
  await click(page, 'T000003', 'amount');
  await rclick(page, 'T000003', 'amount');
  console.log('axe menu (cell):', JSON.stringify(await axe(page, '[role=menu]'), null, 1));
  await page.keyboard.press('Escape');
  const b = await rowHeaderBox(page, 'T000006');
  await page.mouse.click(b.x + 10, b.y + 10, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('axe menu (row):', JSON.stringify(await axe(page, '[role=menu]'), null, 1));
  await page.keyboard.press('Escape');
  await click(page, 'T000003', 'amount');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(500);
  console.log('axe note dialog:', JSON.stringify(await axe(page, '[role=dialog]'), null, 1));
  await page.keyboard.press('Escape');
  await click(page, 'T000004', 'status');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(500);
  console.log('axe readOnly note dialog:', JSON.stringify(await axe(page, '[role=dialog]'), null, 1));
  await page.keyboard.press('Escape');
  // whole page with menu open
  await rclick(page, 'T000003', 'amount');
  const whole = await axe(page);
  console.log('axe whole page with menu:', JSON.stringify(whole.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, first: v.nodes[0] })), null, 1));
  await browser.close();
})();
