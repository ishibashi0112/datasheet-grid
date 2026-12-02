// 最小の再現を実行する(Solid: dev サーバーの /min.html、React: DIST=react-app/dist-min)
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
(async () => {
  const dist = process.env.DIST;
  const base = dist ? 'https://e5.local' : 'http://127.0.0.1:5645';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 } });
  if (dist) await ctx.route('https://e5.local/**', (route) => { const u = new URL(route.request().url()); let p = path.join(__dirname, dist, u.pathname === '/' ? 'index.html' : u.pathname); if (!fs.existsSync(p)) p = path.join(__dirname, dist, 'index.html'); route.fulfill({ status: 200, contentType: p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html', body: fs.readFileSync(p) }); });
  const page = await ctx.newPage();
  const logs = []; page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) logs.push(m.type() + ': ' + m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  const go = async () => { await page.goto(base + (dist ? '/' : '/min.html')); await page.waitForSelector('.ssg-body-row--new'); };
  const st = () => page.evaluate(() => ({ newRow: document.querySelector('.ssg-body-row--new[data-pane=center]')?.getAttribute('data-ssg-new-row'), dataRows: document.querySelectorAll('.ssg-body-row[data-pane=center]:not(.ssg-body-row--new)').length, focus: document.activeElement?.id || document.activeElement?.tagName + '.' + document.activeElement?.className, log: document.querySelector('#log')?.textContent }));
  // 1) 編集中に外の入力欄
  await go();
  await page.click('.ssg-body-row--new [data-ssg-col-key=name]'); await page.keyboard.type('banana');
  await page.click('#outside'); await page.waitForTimeout(500);
  console.log('1) 編集中に外の入力欄を押す:', JSON.stringify(await st()));
  // 1b) 編集中に保存ボタン
  await go();
  await page.click('.ssg-body-row--new [data-ssg-col-key=name]'); await page.keyboard.type('banana');
  await page.click('#save'); await page.waitForTimeout(500);
  console.log('1b) 編集中に保存ボタンを押す:', JSON.stringify(await st()));
  // 2) 編集していない下書きで最後の列の Tab
  await go();
  await page.click('.ssg-body-row--new [data-ssg-col-key=name]'); await page.keyboard.type('banana'); await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('2) 下書き(数量の列・編集していない):', JSON.stringify(await st()));
  await page.keyboard.press('Tab'); await page.waitForTimeout(300);
  console.log('2) 最後の列で Tab:', JSON.stringify(await st()));
  await page.keyboard.type('cherry'); await page.waitForTimeout(200);
  console.log('2) そのまま cherry と打つ:', JSON.stringify(await st()), 'cherry がどこかにある?', await page.evaluate(() => document.body.innerText.includes('cherry')));
  console.log(logs.join('\n'));
  await browser.close();
})();
