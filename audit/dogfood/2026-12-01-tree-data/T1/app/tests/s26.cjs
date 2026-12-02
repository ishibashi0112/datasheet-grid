const L = require('./lib.cjs');
const { openStatic } = require('./static.cjs');
(async () => {
  const { browser, page } = await L.open();
  for (const name of ['budget.csv', '部署予算.csv']) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate((n) => window.__app.grid().downloadCsv(n), name)]);
    console.log('アプリ', name, '→', dl.suggestedFilename());
  }
  // 素の a[download] でも
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['x'])); a.download = '部署予算.csv'; document.body.appendChild(a); a.click(); a.remove(); })]);
  console.log('素の a[download]', dl2.suggestedFilename());
  await browser.close();
  const s = await openStatic('cmp', 'dist', '?mode=flat');
  for (const name of ['budget.csv', '部署予算.csv']) {
    const [dl] = await Promise.all([s.page.waitForEvent('download'), s.page.evaluate((n) => window.__app.grid().downloadCsv(n), name)]);
    console.log('1.8.0', name, '→', dl.suggestedFilename());
  }
  await s.browser.close();
})();
