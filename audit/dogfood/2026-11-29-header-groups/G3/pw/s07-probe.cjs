const L = require('./lib.cjs');
const motion = process.argv[2] || 'ghost';
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1600, height: 700 } });
  await page.selectOption('[data-testid="drag-motion"]', motion);
  await L.pinVia(page, 'contact', '左に固定');
  const cols = await L.colHeaders(page);
  console.log(cols.map((c) => `${c.key}[${c.pane}]@${c.x}-${c.x + c.w}`).join(' '));
  const probe = async (label, getFrom, xs) => {
    for (const x of xs) {
      const from = await getFrom();
      await page.mouse.move(from.x, from.y);
      await page.waitForTimeout(100);
      await page.mouse.down();
      const steps = 10;
      for (let i = 1; i <= steps; i++) { await page.mouse.move(from.x + ((x - from.x) * i) / steps, from.y + 60 * i / steps); await page.waitForTimeout(25); }
      await page.waitForTimeout(150);
      const ind = await L.indicator(page);
      await page.keyboard.press('Escape');
      await page.mouse.up();
      await page.waitForTimeout(300);
      console.log(`${label} pointer x=${x} → indicator ${ind.map((i) => i.x).join(',')}`);
    }
  };
  await probe('左の顧客グループ', () => L.groupGripOf(page, 'customer', 0), [350, 560, 716, 900, 1100]);
  await probe('担当者の列(左固定)', () => L.gripOf(page, 'contact'), [350, 450, 560, 716, 900]);
  await probe('受注番号(左固定・グループなし)', () => L.gripOf(page, 'code'), [350, 560, 716, 980]);
  console.log('order', await L.order(page));
  await browser.close();
})();
