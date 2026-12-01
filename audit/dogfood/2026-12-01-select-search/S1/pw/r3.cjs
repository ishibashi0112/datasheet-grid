const { chromium } = require('playwright');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  for (const w of [120, 150, 220, 320]) {
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 })).newPage();
    await page.goto('http://localhost:5611/repro/index.html?w=' + w);
    await page.waitForSelector('.ssg-root');
    for (const k of ['a', 'b']) {
      const b = await page.locator(`.ssg-body-row[data-row-index="1"] [data-ssg-col-key="${k}"]`).first().boundingBox();
      await page.mouse.dblclick(b.x + 30, b.y + 10);
      await sleep(250);
      const m = await page.evaluate(() => {
        const p = document.querySelector('.ssg-select-editor-popover');
        const o = p.querySelector('.ssg-select-editor-option--highlighted') || p.querySelector('[role="option"]');
        const l = o.querySelector('.ssg-select-editor-option-label') || o; const d = o.querySelector('.ssg-select-editor-option-description');
        return { popW: Math.round(p.getBoundingClientRect().width), labelW: l.clientWidth, labelNeed: l.scrollWidth, descW: d?.clientWidth, descNeed: d?.scrollWidth, title: o.getAttribute('title'), text: o.textContent };
      });
      console.log('w', w, k, JSON.stringify(m));
      if (w === 150) await page.screenshot({ path: path.join(__dirname, 'shots', `r3-w${w}-${k}.png`), clip: { x: 0, y: 0, width: 600, height: 420 } });
      await page.keyboard.press('Escape');
    }
    await page.close();
  }
  await browser.close();
})();
