const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  await page.goto('http://localhost:5761/min.html'); await page.waitForFunction(() => window.__mgrid); await page.waitForTimeout(300);
  const ac = () => page.evaluate(() => JSON.stringify(window.__mgrid.getActiveCell()));
  const click = async () => { const p = await page.evaluate(() => { const h = document.querySelector('[role=columnheader][data-ssg-col-key="name"]').getBoundingClientRect(); const r = document.querySelector('.ssg-body-row[data-row-key="6"] [role=rowheader]').getBoundingClientRect(); return { x: h.x + h.width / 2, y: r.y + r.height / 2 }; }); await page.mouse.click(p.x, p.y); };
  for (const keys of [['ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight'], ['ArrowLeft', 'ArrowLeft', 'End'], ['ArrowLeft', 'Control+ArrowRight'], ['Home', 'End'], ['Control+ArrowLeft', 'Control+ArrowRight']]) {
    await click();
    const out = [];
    for (const k of keys) { await page.keyboard.press(k); out.push(`${k}→${await ac()}`); }
    console.log('氏名 行6(row 5) から:', out.join('  '));
  }
  await browser.close();
})();
