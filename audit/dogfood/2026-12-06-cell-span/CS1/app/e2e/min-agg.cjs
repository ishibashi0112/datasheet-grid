const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  await page.goto('http://localhost:5761/min.html'); await page.waitForFunction(() => window.__mgrid); await page.waitForTimeout(500);
  const p = await page.evaluate(() => { const h = document.querySelector('[role=columnheader][data-ssg-col-key="budget"]').getBoundingClientRect(); const r = document.querySelector('.ssg-body-row[data-row-key="3"] [role=rowheader]').getBoundingClientRect(); return { x: h.x + h.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(400);
  console.log('部署予算の結合(15 行・100)を 1 つ選ぶ:', await page.evaluate(() => [...document.querySelectorAll('.ssg-root [class*=bar]')].map((e) => e.className.split(' ')[0] + ':' + e.innerText).filter((t) => t.includes('セル')).at(-1).replace(/\s+/g, ' ')));
  await page.keyboard.press('Control+f'); await page.keyboard.type('100'); await page.waitForTimeout(600);
  console.log('検索 100:', await page.evaluate(() => document.querySelector('.ssg-find-bar').innerText.replace(/\s+/g, ' ')));
  await page.screenshot({ path: '../shots/min-agg.png' });
  await browser.close();
})();
