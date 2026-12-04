const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 });
  await p.goto('file://' + __dirname + '/index.html');
  await p.waitForFunction(() => document.querySelectorAll('[data-row-key]').length > 5);
  // human edit: double-click memo cell of row 2, type, Enter
  const cell = await p.locator('.ssg-body-row[data-row-key="2"] [role=gridcell]').nth(1).boundingBox();
  await p.mouse.dblclick(cell.x + 20, cell.y + 10);
  await p.keyboard.type('x');
  await p.keyboard.press('Enter');
  await p.mouse.move(5, 5);
  await p.waitForTimeout(800);
  const info = await p.evaluate(() => { const el = document.querySelector('.ssg-save-failed-chip'); if (!el) return null; const r = el.getBoundingClientRect(); return { text: el.textContent, right: r.right, gridRight: document.querySelector('.ssg-root').getBoundingClientRect().right }; });
  console.log('1.13.0:', JSON.stringify(info));
  await p.screenshot({ path: __dirname + '/../shots/v113-savemsg.png', clip: { x: 300, y: 40, width: 500, height: 120 } });
  await b.close();
})();
