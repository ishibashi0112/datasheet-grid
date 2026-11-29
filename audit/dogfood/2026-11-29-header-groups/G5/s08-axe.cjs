const { open, shot, box } = require('./lib.cjs');
const fs = require('fs');
const AXE = fs.readFileSync(require.resolve('./app/node_modules/axe-core/axe.min.js'), 'utf8');
const url = process.argv[2];
async function runAxe(page, label, ctx) {
  await page.evaluate(AXE);
  const res = await page.evaluate(async (ctx) => {
    const r = await window.axe.run(ctx || document, { resultTypes: ['violations'] });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      n: v.nodes.length,
      help: v.help,
      nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} :: ${n.failureSummary.replace(/\s+/g, ' ').slice(0, 220)}`),
    }));
  }, ctx);
  console.log(`\n=== ${label}: ${res.length} violations`);
  for (const v of res) console.log(`- ${v.id} (${v.impact}) x${v.n}: ${v.help}\n   ${v.nodes.join('\n   ')}`);
}
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
(async () => {
  const { browser, page, logs } = await open({ url, init: resetOnce });
  await runAxe(page, 'initial');
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(400);
  const b = await (await page.$('button[aria-label="2027年1月 を閉じる"]')).boundingBox();
  await page.mouse.click(b.x + 10, b.y + 10);
  await page.waitForTimeout(600);
  await runAxe(page, 'jan closed + hscroll');
  await page.mouse.click(sc.x + 700, sc.y + 260);
  await page.waitForTimeout(200);
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(400);
  await runAxe(page, 'column menu open');
  const items = await page.$$('[role=menu] [role^=menuitem]');
  for (const it of items) {
    if ((await it.textContent()).includes('列の表示')) {
      await it.click();
      break;
    }
  }
  await page.waitForTimeout(600);
  await shot(page, '08-toolpanel');
  await runAxe(page, 'tool panel (columns tab)');
  const tp = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    return d
      ? [...d.querySelectorAll('[role=group], [aria-pressed]')]
          .slice(0, 20)
          .map((e) => `${e.getAttribute('role') || e.tagName} label=${e.getAttribute('aria-label')} labelledby=${e.getAttribute('aria-labelledby')} pressed=${e.getAttribute('aria-pressed')} text="${(e.textContent || '').trim().slice(0, 30)}"`)
      : ['no dialog'];
  });
  console.log(tp.join('\n'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.mouse.click(sc.x + 700, sc.y + 260);
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await shot(page, '08-filter');
  await runAxe(page, 'filter popover');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const toggle = await page.$('[aria-label*="詳細を開く"]');
  if (toggle) {
    await toggle.click();
    await page.waitForTimeout(500);
  }
  await shot(page, '08-detail');
  await runAxe(page, 'detail open');
  await page.mouse.dblclick(sc.x + 700, sc.y + 340);
  await page.waitForTimeout(400);
  await runAxe(page, 'editing');
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
