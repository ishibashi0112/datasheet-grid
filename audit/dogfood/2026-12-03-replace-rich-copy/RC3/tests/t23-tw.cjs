// Tailwind の 3 つの読み込み方で検索バーと置換の段の計算後のスタイルを比べる
const L = require('./lib.cjs');
(async () => {
  for (const p of ['', 'tw-unlayered.html', 'tw-layer.html']) {
    const { browser, page, logs } = await L.open(`http://localhost:5663/${p}?rows=2000`, { dsf: 2 });
    await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
    await page.keyboard.press('Control+h');
    await page.keyboard.type('セット'); await page.waitForTimeout(400);
    const st = await page.evaluate(() => {
      const pick = (el, props) => { const cs = getComputedStyle(el); return props.map((k) => cs[k]).join(' / '); };
      const bar = document.querySelector('.ssg-find-bar');
      const inputs = bar.querySelectorAll('input[type=text]');
      const textBtn = bar.querySelector('.ssg-find-bar-text-btn');
      const cb = bar.querySelector('input[type=checkbox]');
      const svg = bar.querySelector('svg');
      return {
        bar: pick(bar, ['boxShadow', 'borderRadius', 'padding', 'backgroundColor']).slice(0, 120),
        input: pick(inputs[1], ['borderTopWidth', 'backgroundColor', 'fontSize', 'padding', 'borderRadius', 'lineHeight']),
        textBtn: pick(textBtn, ['borderTopWidth', 'borderTopColor', 'backgroundColor', 'padding', 'borderRadius', 'fontSize']),
        cb: pick(cb, ['width', 'height', 'margin', 'appearance']),
        svg: pick(svg, ['display', 'verticalAlign']),
      };
    });
    console.log(p || 'layer(components)', JSON.stringify(st, null, 1));
    const box = await page.locator('.ssg-find-bar').boundingBox();
    await page.screenshot({ path: `${L.SHOTS}/23-${p || 'components'}.png`, clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 20 } });
    const errs = logs.filter((l) => !/vite|DevTools/.test(l));
    if (errs.length) console.log(errs.join('\n'));
    await browser.close();
  }
})();
