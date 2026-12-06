const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  // 各行の横の結合の一覧: key:col x span (pane)
  const hspans = async (ids) => page.evaluate((ids) => ids.map((id) => {
    const cells = [...document.querySelectorAll(`[data-row-key="${id}"] [data-ssg-col-key]`)].map((el) => {
      const pane = el.closest('[data-pane]')?.getAttribute('data-pane')?.[0] ?? '?';
      const cs = el.getAttribute('aria-colspan');
      return `${el.getAttribute('data-ssg-col-key')}${cs ? 'x' + cs : ''}(${pane})${el.textContent ? '=' + el.textContent.slice(0, 12) : ''}`;
    });
    return `${id}: ${cells.join(' ')}`;
  }), ids);
  const ids = ['p001', 'p006', 'p007', 'p019'];
  console.log('base'); (await hspans(ids)).forEach((s) => console.log('  ', s));
  const step = async (tid, label) => { await page.click(`[data-testid=${tid}]`); await page.waitForTimeout(400); console.log(label); (await hspans(ids)).forEach((s) => console.log('  ', s)); };
  await step('hide-wed', 'hide Wed');
  await page.screenshot({ path: 'shots/09-hide-wed.png' });
  await step('hide-wed', 'show Wed');
  await step('clamp', 'no clamp');
  await page.screenshot({ path: 'shots/10-noclamp.png' });
  await step('pin-note', 'no clamp + pin note right');
  await page.screenshot({ path: 'shots/11-noclamp-pinnote.png' });
  await step('pin-note', 'unpin note');
  await step('clamp', 'clamp again');
  await step('pin-sun', 'pin Sun right');
  await page.screenshot({ path: 'shots/12-pinsun.png' });
  await step('pin-sun', 'unpin Sun');
  await step('move-note', 'Note before Mon');
  await page.screenshot({ path: 'shots/13-move-note.png' });
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
