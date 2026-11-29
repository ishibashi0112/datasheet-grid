// キーボードだけ: 展開行のトグル → カードへ Tab、ツールパネルでグループごと隠す、列メニューで週の列を左に固定
const { open, shot, box, activeInfo } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const ad = (page) =>
  page.evaluate(() => {
    const id = document.querySelector('.ssg-shell').getAttribute('aria-activedescendant');
    const el = id && document.getElementById(id);
    return el ? `${el.dataset.ssgColKey}@${el.closest('[role=row]').getAttribute('aria-rowindex')}` : 'none';
  });
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  await page.focus('.ssg-bar-input');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown'); // 1 行目の作業
  await page.waitForTimeout(200);
  await page.keyboard.press('Home'); // 先頭の列(グループ列)
  await page.keyboard.press('ArrowLeft'); // 展開トグルの列へ
  await page.waitForTimeout(200);
  console.log('at toggle col:', await ad(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('detail expanded?', await page.evaluate(() => !!document.querySelector('.detail-card')));
  await page.keyboard.press('End');
  await page.waitForTimeout(200);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  console.log('Tab from last col ->', await activeInfo(page));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  console.log('Tab x3 ->', await activeInfo(page));
  await page.keyboard.press('Tab');
  console.log('Tab x4 ->', await activeInfo(page));
  await shot(page, '21-detail-kbd');
  // ツールパネル: 1/4週 の列で Alt+↓ → 列の表示
  await page.focus('.ssg-bar-input');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  console.log('at', await ad(page));
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((m) => m.textContent.trim()));
  const idx = items.findIndex((t) => t.includes('列の表示'));
  for (let i = 0; i < idx; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  console.log('after open tool panel focus:', await activeInfo(page));
  // Tab で 2027年1月 のグループのチェックへ
  let found = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const t = await page.evaluate(() => document.activeElement?.textContent?.trim());
    if (t === '2027年1月') { found = true; break; }
  }
  console.log('reached 2027年1月 group toggle:', found, await activeInfo(page));
  if (found) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(500);
    console.log('after Space: pressed=', await page.evaluate(() => document.activeElement?.getAttribute('aria-pressed')),
      'visible jan cols=', await page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key^="w202701"]')].length),
      'jan group cell=', await page.evaluate(() => { const c = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="jan"]'); return c ? `${c.getAttribute('aria-colspan')} closed=${c.classList.contains('ssg-col-group-cell--closed')} btn=${!!c.querySelector('button')}` : 'none'; }));
    await shot(page, '21-toolpanel-hide-jan');
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('after Esc focus:', await activeInfo(page));
  await shot(page, '21-after-hide-jan');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
