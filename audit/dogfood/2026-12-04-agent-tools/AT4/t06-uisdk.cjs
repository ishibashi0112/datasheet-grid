const { chromium } = require('playwright');
const { save } = require('./lib.cjs');
async function run(mark) {
  const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] });
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('http://localhost:5684/' + (mark ? '?agentMark=' + mark : ''));
  await page.waitForSelector('#assistant');
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  await page.waitForTimeout(400);
  const out = {};
  out.snapshot = await page.evaluate(() => window.agent.snapshot());
  // 列メニューを開いた状態
  const header = page.locator('[data-slot="dialog-content"] [role="columnheader"][data-ssg-col-key="region"]');
  await header.hover();
  await header.locator('button[aria-haspopup="menu"]').click();
  await page.waitForTimeout(300);
  out.snapshotWithMenu = await page.evaluate(() => window.agent.snapshot());
  await page.keyboard.press('Escape');
  out.query = await page.evaluate(() => window.agent.query({ text: '支払い遅延' }));
  out.queryName = await page.evaluate(() => window.agent.query({ text: '高橋物産' }));
  // WebMCP の snapshot も
  out.webmcpSnapshot = await page.evaluate(async () => {
    const tools = await document.modelContext.getTools();
    const t = tools.find((x) => x.name === 'snapshot');
    return await document.modelContext.executeTool(t, {});
  });
  await browser.close();
  return out;
}
(async () => {
  for (const mark of ['', 'secret', 'hidden']) {
    const out = await run(mark);
    save(`t06-uisdk-${mark || 'none'}.json`, out);
    const text = JSON.stringify(out.snapshot);
    const dlg = out.snapshot.find((c) => c.component === 'dialog');
    console.log('== mark:', mark || '(none)');
    console.log(' snapshot entries:', out.snapshot.map((c) => `${c.ref}:${c.component}:${c.label ?? ''}${c.disabled ? ':disabled' : ''}`).join(', '));
    console.log(' dialog.text length:', JSON.stringify(dlg?.text ?? '').length, ' contains 社外秘:', text.includes('社外秘'), ' contains 与信枠:', text.includes('与信枠'));
    console.log(' dialog.buttons:', JSON.stringify(dlg?.buttons));
    console.log(' with menu entries:', out.snapshotWithMenu.map((c) => `${c.ref}:${c.component}:${c.label ?? ''}`).join(', '), ' menu text has フィルター…:', JSON.stringify(out.snapshotWithMenu).includes('フィルター…'));
    console.log(' query 支払い遅延:', JSON.stringify(out.query).slice(0, 400));
    console.log(' query 高橋物産:', JSON.stringify(out.queryName).slice(0, 300));
    console.log(' webmcp snapshot contains 社外秘:', String(out.webmcpSnapshot).includes('社外秘'), 'len', String(out.webmcpSnapshot).length);
  }
})();
