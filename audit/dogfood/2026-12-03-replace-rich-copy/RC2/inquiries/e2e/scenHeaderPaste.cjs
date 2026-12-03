const L = require('./lib.cjs');
const readClip = (page) => page.evaluate(async () => { const items = await navigator.clipboard.read(); const out = {}; for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text(); return out; });
(async () => {
  const url = process.argv[2] || '/';
  await L.resetServer();
  const { browser, page, logs } = await L.open(url);
  // 1-cell copy
  await (await L.cellLocator(page, 'INQ-00001', 'customer')).click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  console.log('1-cell copy:', JSON.stringify((await readClip(page))['text/plain']));
  const scenario = async (label, between) => {
    await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
    await (await L.cellLocator(page, 'INQ-00002', 'customer')).click({ modifiers: ['Shift'] });
    await page.keyboard.press('Control+c');
    await page.waitForTimeout(300);
    const dotted = await page.evaluate(() => !!document.querySelector('.ssg-copy-range-overlay'));
    await between();
    await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
    await (await L.cellLocator(page, 'INQ-00020', 'subject')).click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(400);
    const ch = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed);
    console.log(label.padEnd(26), 'dotted after copy:', dotted, '| pasted rows:', ch.map((c) => `${c.id}=${c.after.subject ?? '(same)'}`).join(' ; '));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
  };
  await scenario('paste right away', async () => {});
  await scenario('Escape then paste', async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(100); });
  await scenario('click cell then paste', async () => {});
  await scenario('edit a cell then paste', async () => {
    await (await L.cellLocator(page, 'INQ-00030', 'subject')).dblclick();
    await page.keyboard.type('x'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  });
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
