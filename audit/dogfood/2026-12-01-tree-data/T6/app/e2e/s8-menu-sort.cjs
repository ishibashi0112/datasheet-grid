// 8. 右クリックメニュー(部下を追加・配下を開く・上司なし・削除)と並べ替え
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');

async function checkSorted(page, key, dir, label) {
  const r = await page.evaluate(({ key, dir }) => {
    // 描いている行で、同じ親のきょうだいが key の順に並んでいるか(子を持つ行は集計値)
    const els = [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')].sort((a, b) => a.getAttribute('data-row-index') - b.getAttribute('data-row-index'));
    const rows = window.__rows;
    const byId = new Map(rows.map((x) => [x.id, x]));
    const kids = new Map();
    for (const x of rows) if (x.managerId) { if (!kids.has(x.managerId)) kids.set(x.managerId, []); kids.get(x.managerId).push(x); }
    const agg = (x) => (kids.has(x.id) ? kids.get(x.id).reduce((a, c) => a + agg(c), 0) : x.salary ?? 0);
    const val = (x) => (key === 'salary' ? agg(x) : x[key]);
    const groups = new Map();
    for (const el of els) {
      const x = byId.get(el.getAttribute('data-row-key'));
      const pk = x.managerId ?? '(root)';
      if (!groups.has(pk)) groups.set(pk, []);
      groups.get(pk).push(x);
    }
    const errs = [];
    for (const [pk, list] of groups) {
      for (let i = 1; i < list.length; i++) {
        const a = val(list[i - 1]);
        const b = val(list[i]);
        const c = typeof a === 'number' ? a - b : String(a).localeCompare(String(b), 'ja');
        if ((dir === 'asc' && c > 0) || (dir === 'desc' && c < 0)) errs.push(`${pk}: ${list[i - 1].name}(${a}) と ${list[i].name}(${b})`);
      }
    }
    return { errs: errs.slice(0, 5), groups: groups.size };
  }, { key, dir });
  console.log(`${r.errs.length ? 'NG' : 'OK'} [並べ替え] ${label}: 描いた行のきょうだいの組 ${r.groups}`);
  r.errs.forEach((e) => console.log('   ', e));
}

(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const k = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]').getAttribute('data-row-key');
    const D = rows.find((r) => r.id === k);
    return { D };
  });
  // 右クリック → 配下をすべて開く
  const b = await cellBox(page, p.D.id, 'name');
  const n0 = await page.evaluate(() => window.__openLog.length);
  await page.mouse.click(b.x + b.width - 30, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await shot(page, 's8-menu');
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], .ssg-menu-item')].map((e) => e.textContent));
  console.log('メニュー:', JSON.stringify(items));
  await page.getByRole('menuitem', { name: '配下をすべて開く' }).click();
  await page.waitForTimeout(500);
  console.log('配下をすべて開く: onTreeRowOpenChange', (await page.evaluate(() => window.__openLog.length)) - n0, '回');
  await checkTree(page, '配下をすべて開く');
  // Shift+F10 で開いて「この人の部下を追加」
  await page.mouse.click(b.x + b.width - 30, b.y + b.height / 2);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  console.log('Shift+F10 のフォーカス:', focused);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  const added = await page.evaluate(() => window.__rows[window.__rows.length - 1]);
  console.log('足した:', added.id, added.managerId === p.D.id, 'view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), added.id));
  await checkTree(page, '右クリックで部下を追加');
  // 上司なしにする(部長を一番上へ)
  await page.evaluate((k) => window.__grid.revealRow(k), p.D.id);
  await page.waitForTimeout(300);
  const b2 = await cellBox(page, p.D.id, 'title');
  await page.mouse.click(b2.x + 30, b2.y + b2.height / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '上司なしにする' }).click();
  await page.waitForTimeout(500);
  console.log('上司なし:', JSON.stringify(await page.evaluate((k) => window.__rows.find((r) => r.id === k).managerId, p.D.id)), 'view', await page.evaluate((k) => window.__grid.getViewRowIndex(k), p.D.id));
  await checkTree(page, '上司なしにする');
  await page.evaluate(() => window.__grid.undo());
  await page.waitForTimeout(400);
  // 並べ替え(列見出しを押す)
  await page.getByRole('button', { name: '全部開く' }).click();
  await page.waitForTimeout(300);
  for (const [key, title] of [['name', '氏名'], ['joinedAt', '入社日'], ['salary', '年収(万円)']]) {
    const h = page.locator(`.ssg-header-cell[data-ssg-col-key="${key}"], [role="columnheader"][data-ssg-col-key="${key}"]`).first();
    const hb = await h.boundingBox();
    await page.keyboard.down('Shift');
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
    await page.keyboard.up('Shift');
    await page.waitForTimeout(500);
    const sort = await page.evaluate(() => JSON.stringify(window.__grid.getState().sort));
    const dir = JSON.parse(sort)[0]?.direction;
    for (const top of [0, 40000, 120000]) {
      await page.evaluate((t) => window.__grid.setScrollPosition({ top: t }), top);
      await page.waitForTimeout(250);
      await checkSorted(page, key, dir, `${title} ${dir} スクロール ${top}`);
    }
    await page.evaluate(() => window.__grid.setScrollPosition({ top: 0 }));
    await page.waitForTimeout(200);
    await shot(page, `s8-sort-${key}`);
    await page.evaluate(() => window.__grid.applyState({ sort: [] }));
    await page.waitForTimeout(400);
    await page.evaluate((k) => window.__grid.applyState({ sort: [{ columnKey: k, direction: 'desc' }] }), key);
    await page.waitForTimeout(500);
    for (const top of [0, 60000]) {
      await page.evaluate((t) => window.__grid.setScrollPosition({ top: t }), top);
      await page.waitForTimeout(250);
      await checkSorted(page, key, 'desc', `${title} desc スクロール ${top}`);
    }
    await page.evaluate(() => window.__grid.applyState({ sort: [] }));
    await page.waitForTimeout(400);
  }
  // 並べ替え中に上司を変える(移した行は新しい親のきょうだいの中で並ぶ?)
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'name', direction: 'asc' }] }));
  await page.waitForTimeout(400);
  const mv = await page.evaluate(() => {
    const rows = window.__rows;
    const L = rows.filter((r) => r.title === '係長');
    const kid = rows.find((r) => r.managerId === L[0].id);
    window.__grid.applyRows(rows.map((r) => (r.id === kid.id ? { ...r, managerId: L[1].id } : r)));
    return { kid: kid.id, to: L[1].id };
  });
  await page.waitForTimeout(400);
  await page.evaluate((k) => window.__grid.revealRow(k), mv.kid);
  await page.waitForTimeout(400);
  await checkSorted(page, 'name', 'asc', '氏名で並べたまま上司を変えた');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();