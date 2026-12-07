// 欄なしの表のフィルター画面(数・文字・日付): 候補 vs 1.16.0
const { open } = require('../pw/lib.cjs');
const tag = process.env.BASE?.includes('5785') ? '1160' : 'cand';
(async () => {
  const { browser, page } = await open('?hf=0');
  const out = [];
  for (const [key, steps] of [['count', 4], ['staff', 2], ['date', 0], ['content', 5]]) {
    const hb = await page.locator('.ssg-header-cell[data-ssg-col-key="date"]').first().boundingBox();
    await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
    for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Alt+ArrowDown');
    await page.waitForTimeout(500);
    await page.getByRole('menuitem', { name: /フィルター…/ }).first().click();
    await page.waitForTimeout(700);
    const pop = page.locator('.ssg-filter-popover');
    out.push(`${key}: ` + JSON.stringify((await pop.innerText()).replace(/\n/g, '|').slice(0, 300)));
    await page.mouse.move(5, 790);
    await page.waitForTimeout(500);
    const b = await pop.boundingBox();
    await page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t20b-${tag}-${key}.png`, clip: b });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  console.log(out.join('\n'));
  await browser.close();
})();
