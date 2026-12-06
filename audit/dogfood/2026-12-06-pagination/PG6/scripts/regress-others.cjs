// ほかの表で同じ操作をして、通知・DOM・サーバーへ送った中身を JSON に出す
const fs = require('fs');
const L = require('./lib.cjs');

async function run(port, tag, path, fn) {
  const out = [];
  const { browser, page, msgs } = await L.open(port, path, { query: 'delay=300&saveDelay=200' });
  const step = async (name, extra) => {
    out.push({ name, sig: await L.sig(page), log: await L.takeLog(page), server: await L.serverLog(page), ...(extra || {}) });
  };
  await page.waitForTimeout(800);
  await step('open');
  await page.screenshot({ path: `../shots/reg-${tag}-${path}-1.png` });
  await fn(page, step);
  await page.screenshot({ path: `../shots/reg-${tag}-${path}-2.png` });
  out.push({ name: 'console', msgs });
  await browser.close();
  return out;
}

const scenarios = {
  ssrm: async (page, step) => {
    await page.waitForTimeout(600);
    await step('loaded');
    await L.clickCell(page, 2, 'stock');
    await page.keyboard.type('77');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    await step('edit', { text: await L.cellText(page, 2, 'stock') });
    await page.evaluate(() => window.__h.ssrm.scrollToRow(5000, { align: 'start' }));
    await page.waitForTimeout(900);
    await step('scroll');
    await page.evaluate(() => window.__h.ssrm.applyState({ sort: [{ columnKey: 'price', direction: 'desc' }] }));
    await page.waitForTimeout(900);
    await step('sort', { state: await page.evaluate(() => window.__h.ssrm.getState()) });
    await page.evaluate(() => window.__h.ssrm.refreshServerSide());
    await page.waitForTimeout(900);
    await step('refresh', { counts: await page.evaluate(() => window.__h.ssrm.getRowCounts()) });
  },
  tree: async (page, step) => {
    await page.getByRole('button', { name: 'すべて開く' }).click();
    await page.waitForTimeout(500);
    await step('expandAll', { counts: await page.evaluate(() => window.__h.tree.getRowCounts()) });
    await L.clickCell(page, 2, 'budget');
    await page.keyboard.type('500000');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await step('edit', { text: await L.cellText(page, 2, 'budget'), parent: await L.cellText(page, 1, 'budget'), top: await L.cellText(page, 0, 'budget') });
    // 親の開閉を見出しのトグルで
    const toggle = page.locator('.ssg-tree-toggle').first();
    await toggle.click();
    await page.waitForTimeout(400);
    await step('toggle', { state: await page.evaluate(() => window.__h.tree.getState()) });
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    await step('undo', { changes: await page.evaluate(() => window.__h.tree.getChanges().cellCount) });
  },
  group: async (page, step) => {
    await page.getByRole('button', { name: 'すべて閉じる' }).click();
    await page.waitForTimeout(500);
    await step('collapseAll', { groups: await page.evaluate(() => window.__h.group.getGroupRows().length), state: await page.evaluate(() => window.__h.group.getState()) });
    const t = page.locator('.ssg-group-cell button').first();
    await t.click();
    await page.waitForTimeout(400);
    await step('expandOne');
    await L.clickCell(page, 2, 'qty');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('99');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await step('edit', { text: await L.cellText(page, 2, 'qty') });
    await page.getByRole('button', { name: 'CSV' }).click();
    await step('csv');
  },
  label: async (page, step) => {
    await L.clickCell(page, 1, 'qty');
    await page.keyboard.type('5');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await step('edit', { text: await L.cellText(page, 1, 'qty') });
    await L.clickCell(page, 1, 'qty');
    const fh = await page.locator('.ssg-fill-handle').boundingBox();
    const target = await page.locator(L.cellSel(5, 'qty')).first().boundingBox();
    await page.mouse.move(fh.x + 4, fh.y + 4);
    await page.mouse.down();
    await page.mouse.move(fh.x + 4, fh.y + 30, { steps: 4 });
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await step('fill', { qty: await Promise.all([1, 2, 3, 4, 5, 6].map((r) => L.cellText(page, r, 'qty'))) });
    await page.getByRole('button', { name: 'CSV' }).click();
    await step('csv');
  },
  diff: async (page, step) => {
    await page.waitForTimeout(500);
    for (let i = 0; i < 4; i++) {
      await page.locator('.toolbar').getByRole('button', { name: '次の変更' }).click();
      await page.waitForTimeout(250);
    }
    await step('next4', { active: await page.evaluate(() => window.__h.diff.getActiveCell()) });
    await page.locator('.toolbar').getByRole('button', { name: '前の変更' }).click();
    await page.waitForTimeout(250);
    await step('prev', { active: await page.evaluate(() => window.__h.diff.getActiveCell()) });
    await page.evaluate(() => window.__h.diff.openFind({ query: '新商品', replace: true }));
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => window.__h.diff.replaceAll('新製品'));
    await page.waitForTimeout(300);
    await step('replaceAll', { r, changes: await page.evaluate(() => { const c = window.__h.diff.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount }; }) });
  },
};

(async () => {
  const port = process.argv[2];
  const tag = process.argv[3];
  const only = process.argv[4];
  const result = {};
  for (const [path, fn] of Object.entries(scenarios)) {
    if (only && only !== path) continue;
    result[path] = await run(port, tag, path, fn);
  }
  fs.writeFileSync(`../out-reg-others-${tag}.json`, JSON.stringify(result, null, 1));
  console.log('done', tag);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
