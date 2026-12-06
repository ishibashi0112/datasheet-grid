const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
const scan = (page, label) => page.evaluate(({ label, src }) => {
  const CJK = new RegExp(src);
  const out = [];
  const roots = [...document.querySelectorAll('.ssg-root, [class*="ssg-"]')].filter((e) => !e.closest('.ssg-root') || e.classList.contains('ssg-root'));
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (el.closest('[role="gridcell"]')) continue; // data
      for (const a of ['aria-label', 'title', 'data-ssg-tooltip', 'placeholder', 'aria-description', 'aria-roledescription', 'aria-valuetext']) {
        const v = el.getAttribute(a);
        if (v && CJK.test(v)) out.push(`${a}=${v} <${el.className}>`);
      }
      for (const n of el.childNodes) if (n.nodeType === 3 && CJK.test(n.textContent)) out.push(`text=${n.textContent.trim().slice(0, 60)} <${el.className}>`);
    }
  }
  return { label, hits: [...new Set(out)].slice(0, 20) };
}, { label, src: CJK.source });
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/empty');
  await page.waitForTimeout(300);
  log(JSON.stringify(await scan(page, 'skeleton loading')));
  await page.waitForTimeout(2000);
  log(JSON.stringify(await scan(page, 'page 1')));
  await page.getByRole('button', { name: 'Page 2', exact: true }).click();
  await page.waitForTimeout(300);
  log(JSON.stringify(await scan(page, 'page 2 (live)')));
  log('live regions', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => `${e.getAttribute('aria-live')}:${e.textContent}`))));
  // hover the next button for tooltip
  await page.getByRole('button', { name: 'Next page' }).hover();
  await page.waitForTimeout(1200);
  log('tooltip', await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map((e) => e.textContent).join('|')));
  await shot(page, 'tooltip-next.png', { clip: { x: 700, y: 560, width: 520, height: 120 } });
  // loading with rows
  await page.evaluate(() => { window.__simFail = '0'; window.__simDelay = 2000; });
  await page.getByTestId('reload').click();
  await page.waitForTimeout(300);
  log(JSON.stringify(await scan(page, 'reload loading')));
  await page.waitForTimeout(2500);
  // column menu
  await page.locator('[role=columnheader][data-ssg-col-key=qty]').hover(); await page.waitForTimeout(300); await page.getByRole('button', { name: 'Column menu for Qty' }).click({ force: true });
  await page.waitForTimeout(500);
  log(JSON.stringify(await scan(page, 'column menu')));
  await page.keyboard.press('Escape');
  // narrow
  await page.setViewportSize({ width: 420, height: 800 });
  await page.waitForTimeout(500);
  log(JSON.stringify(await scan(page, 'narrow')));
  await browser.close();
  // band narrow
  const b2 = await open({ viewport: { width: 420, height: 800 } });
  await b2.page.goto(BASE + '/band?page=4');
  await b2.page.waitForTimeout(2000);
  log(JSON.stringify(await scan(b2.page, 'band narrow')));
  await shot(b2.page, 'band-narrow.png');
  log(interesting(b2.logs).join('\n'));
  await b2.browser.close();
  log(interesting(logs).join('\n'));
})();
