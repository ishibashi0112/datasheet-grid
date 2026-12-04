const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  // サーバーへ送られる body を捕まえる
  let chatBody = null;
  page.on('request', (req) => { if (req.url().endsWith('/api/chat')) chatBody = req.postDataJSON(); });
  await page.goto('http://localhost:3681/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: '原価を教えて' }).click();
  await page.waitForTimeout(3000);
  fs.writeFileSync('../chat-body-1.json', JSON.stringify(chatBody, null, 1));
  console.log(logs.join('\n'));
  await page.screenshot({ path: '../shots/02-firstchat.png' });
  await browser.close();
})();
