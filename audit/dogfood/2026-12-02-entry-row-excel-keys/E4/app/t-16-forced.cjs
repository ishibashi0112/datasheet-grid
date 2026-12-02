const { open, active, rowsLen, SHOTS } = require('./t-common.cjs');
(async () => {
  for (const mode of ['none', 'active']) {
    const { browser, page } = await open({ dsf: 2 });
    await page.emulateMedia({ forcedColors: mode });
    const k = page.keyboard;
    for (let n = 0; n < 7; n++) await k.press('Tab');
    await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
    // 2 行足す
    await k.type('2026-12-18'); await k.press('Enter');
    await k.type('2026-12-19'); await k.press('Enter');
    // 既存の行を 1 つ直す(未保存の三角)
    await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('ArrowRight'); await k.press('ArrowRight');
    await k.type('10:00'); await k.press('Enter');
    // 下書き
    await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
    await k.type('2026-12-20'); await k.press('Tab');
    await k.press('ArrowRight');
    await page.waitForTimeout(400);
    const box = await page.locator('.ssg-root').boundingBox();
    await page.screenshot({ path: SHOTS + `16-forced-${mode}.png`, clip: { x: box.x, y: box.y + box.height - 230, width: 560, height: 230 } });
    // 空の入力行も
    await k.press('Escape');
    await page.waitForTimeout(200);
    await page.screenshot({ path: SHOTS + `16-forced-${mode}-empty.png`, clip: { x: box.x, y: box.y + box.height - 120, width: 560, height: 120 } });
    const styles = await page.evaluate(() => {
      const h = document.querySelector('.ssg-row-header-cell--added');
      const n = document.querySelector('.ssg-row-header-cell--new');
      const cs = (el, p) => el ? getComputedStyle(el, p) : null;
      return {
        addedHdr: h ? { bs: cs(h).boxShadow, bl: cs(h).borderLeft, before: cs(h, '::before').content + ' ' + cs(h, '::before').backgroundColor + ' ' + cs(h, '::before').width, after: cs(h, '::after').content + ' ' + cs(h, '::after').backgroundColor } : null,
        newHdr: n ? { color: cs(n).color, bg: cs(n).backgroundColor } : null,
        newCellBg: getComputedStyle(document.querySelector('.ssg-body-row--new .ssg-body-cell')).backgroundColor,
      };
    });
    console.log(mode, JSON.stringify(styles));
    await browser.close();
  }
})();
