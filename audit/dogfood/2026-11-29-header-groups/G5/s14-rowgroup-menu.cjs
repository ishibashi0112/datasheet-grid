// 列メニューから行のグループ化を外す / 付ける ときの見出しの段
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const groupsInfo = (page) =>
  page.evaluate(() => {
    const g = [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => `${c.dataset.ssgColGroup}:${c.getAttribute('aria-colindex')}+${c.getAttribute('aria-colspan')}`);
    const h = [...document.querySelectorAll('.ssg-header-row [role=columnheader]')].slice(0, 8).map((c) => `${c.getAttribute('aria-colindex')}:${(c.textContent || '').replace('⋮', '').trim()}`);
    return `groups=${g.join(' ')}\n   heads=${h.join(' ')}`;
  });
async function menuItem(page, colKey, text) {
  const hb = await box(page, `.ssg-header-row [data-ssg-col-key="${colKey}"]`);
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height - 8, { button: 'right' });
  await page.waitForTimeout(400);
  const items = await page.$$('[role=menu] [role^=menuitem]');
  const labels = [];
  for (const it of items) labels.push((await it.textContent()).trim());
  const target = items[labels.findIndex((l) => l.includes(text))];
  if (!target) {
    console.log('menu has no', text, labels);
    await page.keyboard.press('Escape');
    return false;
  }
  await target.click();
  await page.waitForTimeout(700);
  return true;
}
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  console.log('initial', await groupsInfo(page));
  await menuItem(page, 'name', 'グループ化を外す');
  console.log('ungrouped', await groupsInfo(page));
  await shot(page, '14-ungrouped', { x: 0, y: 40, width: 1400, height: 300 });
  await menuItem(page, 'status', 'この列でグループ化');
  console.log('group by status', await groupsInfo(page));
  await shot(page, '14-group-status', { x: 0, y: 40, width: 1400, height: 300 });
  await menuItem(page, 'name', 'グループ化を外す');
  console.log('ungroup again', await groupsInfo(page));
  await shot(page, '14-ungroup-again', { x: 0, y: 40, width: 1400, height: 300 });
  // 状態が作業グループの中へ戻るか(列の並び)
  console.log('status header index:', await page.evaluate(() => document.querySelector('.ssg-header-row [data-ssg-col-key="status"]')?.getAttribute('aria-colindex')));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
