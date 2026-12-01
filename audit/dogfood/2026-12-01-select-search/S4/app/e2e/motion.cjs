const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  for (const rm of ['reduce', 'no-preference']) {
    const { browser, page, logs } = await open({ reducedMotion: rm });
    await clickCell(page, 'IN-00003', 'equipmentId', { dbl: true });
    await page.waitForTimeout(50);
    const r = await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const cs = getComputedStyle(p); const sc = document.querySelector('.ssg-select-editor-scroller'); return { cls: p.className, anim: cs.animationName, dur: cs.animationDuration, rootMotionOff: !!document.querySelector('.ssg-root.ssg-motion-off, .ssg-motion-off .ssg-root'), scrollBehavior: getComputedStyle(sc).scrollBehavior, popInMotionOff: !!p.closest('.ssg-motion-off') || p.classList.contains('ssg-motion-off') }; });
    console.log(rm, r);
    // ↓ で一覧がスクロールするとき smooth か
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
    const t0 = await page.evaluate(() => document.querySelector('.ssg-select-editor-scroller').scrollTop);
    await page.waitForTimeout(400);
    const t1 = await page.evaluate(() => document.querySelector('.ssg-select-editor-scroller').scrollTop);
    console.log('  scroll immediate', t0, 'after 400ms', t1);
    await browser.close();
  }
})();
