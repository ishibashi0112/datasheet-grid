// 保存を待つ間に直したセル(送っていない)が、markChangesSaved(changes) + applyRows(今の行に返った行を重ねる, asSaved) の後に未保存に残るか
const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  await page.goto(process.argv[2]);
  await page.waitForSelector('.ssg-body-cell');
  const edit = async (row, text) => { await page.locator(`.ssg-body-row[data-row-index="${row}"] [data-ssg-col-key="name"]`).click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await sleep(200); };
  await edit(0, 'A');
  await page.evaluate(() => { window.sent = window.grid.getChanges(); });
  await edit(1, 'B'); // 待つ間に直した(送っていない)
  console.log('待つ間:', JSON.stringify(await page.evaluate(() => window.grid.getChanges().rows.map((r) => r.rowKey))));
  await page.evaluate(() => {
    const g = window.grid; g.markChangesSaved(window.sent);
    const returned = new Map(window.sent.rows.map((c) => [c.rowKey, { ...c.row, name: c.row.name.toLowerCase() }]));
    g.applyRows((prev) => prev.map((r) => returned.get(r.id) ?? r), { asSaved: true });
  });
  await sleep(300);
  console.log('保存の後:', JSON.stringify(await page.evaluate(() => window.grid.getChanges().rows.map((r) => r.rowKey))), '(期待: ["r2"])', JSON.stringify(await page.evaluate(() => window.rows().map((r) => r.name))));
  console.log(logs.join('\n'));
  await browser.close();
})();
