// グループの見出しを押したまま隣のグループの見出しの上へ動かす → どこまで選ぶか(Shift+クリックと比べる)
const { open, shot, box, drag } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  const sl = () => page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollLeft);
  const sel = () => page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')].map((c) => c.dataset.ssgColKey))].join(','));
  for (const mode of ['drag', 'shift']) {
    await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 600));
    await page.waitForTimeout(400);
    const jan = await box(page, '.ssg-col-group-cell[data-ssg-col-group="jan"]');
    const feb = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
    const from = { x: jan.x + jan.width / 2, y: jan.y + jan.height / 2 };
    const to = { x: feb.x + 30, y: feb.y + feb.height / 2 };
    if (mode === 'drag') await drag(page, from, to, 10);
    else {
      await page.mouse.click(from.x, from.y);
      await page.keyboard.down('Shift');
      await page.mouse.click(to.x, to.y);
      await page.keyboard.up('Shift');
    }
    await page.waitForTimeout(300);
    console.log(mode, `from jan(${Math.round(from.x)}) to feb(${Math.round(to.x)}) scrollLeft=${await sl()} ->`, await sel());
    await shot(page, `24-${mode}`, { x: 0, y: 40, width: 1400, height: 300 });
  }
  await browser.close();
})();
