// Chrome のアクセシビリティツリーで、見出しの段の役割・名前・行と列の番号を見る
const { open } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
(async () => {
  const { browser, context, page, logs } = await open({ init: resetOnce });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 600));
  await page.waitForTimeout(400);
  const cdp = await context.newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map((n) => [n.nodeId, n]));
  const prop = (n, name) => n.properties?.find((p) => p.name === name)?.value?.value;
  const rows = nodes.filter((n) => n.role?.value === 'row');
  let shown = 0;
  for (const r of rows) {
    const kids = (r.childIds || []).map((id) => byId.get(id)).filter((k) => k && k.role?.value !== 'none' && k.role?.value !== 'generic' && !k.ignored);
    const cells = kids.filter((k) => ['columnheader', 'rowheader', 'gridcell'].includes(k.role?.value));
    if (!cells.some((c) => c.role.value === 'columnheader')) continue;
    console.log(`row rowindex=${prop(r, 'rowindex') ?? '-'} name="${r.name?.value ?? ''}"`);
    for (const c of cells.slice(0, 8)) {
      console.log(`   ${c.role.value} col=${prop(c, 'colindex')} span=${prop(c, 'colspan') ?? ''} name="${(c.name?.value ?? '').slice(0, 60)}"`);
    }
    if (++shown > 8) break;
  }
  // 見出しの段の開閉ボタン
  const btns = nodes.filter((n) => n.role?.value === 'button' && /を閉じる|を開く/.test(n.name?.value ?? ''));
  console.log('toggle buttons:', btns.map((b) => `${b.name.value} expanded=${prop(b, 'expanded')} focusable=${prop(b, 'focusable')}`).join(' | '));
  await browser.close();
})();
