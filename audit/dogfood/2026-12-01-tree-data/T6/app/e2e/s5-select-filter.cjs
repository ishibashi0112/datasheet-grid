// 5. 行選択の全選択と絞り込み(閉じた中の行・当たっていない親)・選んだ行の getExportData
const { launch, checkTree, shot } = require('./lib.cjs');
const Q = '開発第二部一課';

async function checkFiltered(page, label) {
  const r = await page.evaluate((Q) => {
    const rows = window.__rows;
    const byId = new Map(rows.map((x) => [x.id, x]));
    const matched = new Set(rows.filter((x) => x.department.includes(Q)).map((x) => x.id));
    const shown = new Set(matched);
    for (const id of matched) {
      let cur = byId.get(id).managerId;
      while (cur && byId.has(cur)) {
        shown.add(cur);
        cur = byId.get(cur).managerId;
      }
    }
    const children = new Map();
    const roots = [];
    for (const x of rows) {
      if (!shown.has(x.id)) continue;
      if (x.managerId && shown.has(x.managerId)) {
        if (!children.has(x.managerId)) children.set(x.managerId, []);
        children.get(x.managerId).push(x);
      } else roots.push(x);
    }
    const leafSum = (x) => {
      const k = children.get(x.id);
      return k ? k.reduce((a, c) => a + leafSum(c), 0) : x.salary ?? 0;
    };
    const exp = [];
    const walk = (list, lvl) =>
      list.forEach((x, i) => {
        exp.push({ key: x.id, lvl, pos: i + 1, size: list.length, matched: matched.has(x.id), kids: !!children.get(x.id), sum: children.get(x.id) ? leafSum(x) : x.salary });
        if (children.get(x.id)) walk(children.get(x.id), lvl + 1);
      });
    walk(roots, 0);
    const errs = [];
    const tg = document.querySelector('[role="treegrid"]');
    if (Number(tg.getAttribute('aria-rowcount')) !== exp.length + 1) errs.push(`aria-rowcount ${tg.getAttribute('aria-rowcount')} != ${exp.length + 1}`);
    for (const el of document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')) {
      const i = Number(el.getAttribute('data-row-index'));
      const e = exp[i];
      if (!e) { errs.push(`余分な行 ${i}`); continue; }
      const m = [];
      if (el.getAttribute('data-row-key') !== e.key) m.push(`key ${el.getAttribute('data-row-key')} != ${e.key}`);
      if (Number(el.getAttribute('aria-level')) !== e.lvl + 1) m.push('level');
      if (Number(el.getAttribute('aria-posinset')) !== e.pos || Number(el.getAttribute('aria-setsize')) !== e.size) m.push(`pos ${el.getAttribute('aria-posinset')}/${el.getAttribute('aria-setsize')} != ${e.pos}/${e.size}`);
      const unmatched = el.classList.contains('ssg-body-row--tree-unmatched');
      if (unmatched === e.matched) m.push(`unmatched の印 ${unmatched}`);
      const sal = el.querySelector('[data-ssg-col-key="salary"]');
      if (sal && Number(sal.textContent.replace(/[^0-9]/g, '')) !== e.sum) m.push(`年収 ${sal.textContent} != ${e.sum}`);
      if (m.length) errs.push(`${i}: ${m.join(', ')}`);
    }
    return { errs: errs.slice(0, 10), shown: exp.length, matched: matched.size, top: document.querySelector('.ssg-bar')?.textContent?.slice(0, 80) };
  }, Q);
  console.log(`${r.errs.length ? 'NG' : 'OK'} [絞り込み] ${label}: 見せる ${r.shown} / 当たった ${r.matched}`);
  r.errs.forEach((e) => console.log('   ', e));
  return r;
}

(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' }); // depth 2
  // 絞り込む(閉じた中の行に当たる)
  await page.getByPlaceholder('グローバルフィルター').click();
  await page.keyboard.type(Q);
  await page.waitForTimeout(800);
  await checkFiltered(page, `全体フィルター「${Q}」`);
  console.log('バー:', await page.locator('.ssg-root').evaluate((el) => [...el.querySelectorAll('.ssg-bar-chip, .ssg-top-bar span')].map((s) => s.textContent).slice(0, 6).join(' | ')));
  await shot(page, 's5-filter');
  // 絞り込みの間に親を手で閉じる
  const sec = await page.evaluate((Q) => window.__rows.find((r) => r.department === Q && r.title === '係長').id, Q);
  await page.locator(`.ssg-body-row[data-row-key="${sec}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(300);
  console.log('絞り込み中に閉じた: closedTreeRows に入るか', await page.evaluate((k) => (window.__grid.getState().closedTreeRows ?? []).includes(k), sec), 'aria-expanded', await page.locator(`.ssg-body-row[data-pane="center"][data-row-key="${sec}"]`).getAttribute('aria-expanded'));
  // 全選択(左上のチェックボックス)
  await page.locator('.ssg-corner-cell, [role="columnheader"] .ssg-row-checkbox, .ssg-header-row .ssg-row-checkbox').first().click();
  await page.waitForTimeout(300);
  const sel = await page.evaluate((Q) => {
    const g = window.__grid;
    const keys = new Set(g.getSelectedRowKeys().map(String));
    const rows = window.__rows;
    const matched = rows.filter((r) => r.department.includes(Q));
    const byId = new Map(rows.map((r) => [r.id, r]));
    const parents = new Set();
    for (const m of matched) { let c = m.managerId; while (c) { parents.add(c); c = byId.get(c)?.managerId; } }
    const unmatchedParents = [...parents].filter((p) => !byId.get(p).department.includes(Q));
    return {
      count: g.getSelectedRowCount(), keys: keys.size, model: g.getRowSelection().type,
      allMatched: matched.every((m) => keys.has(m.id)),
      unmatchedParentsSelected: unmatchedParents.filter((p) => keys.has(p)).length,
      matched: matched.length,
      header: document.querySelector('.ssg-header-row .ssg-row-checkbox, .ssg-row-checkbox[aria-label*="すべて"]')?.getAttribute('data-state'),
      headerLabel: document.querySelector('.ssg-row-checkbox[aria-label*="すべて"], .ssg-header-row .ssg-row-checkbox')?.getAttribute('aria-label'),
    };
  }, Q);
  console.log('全選択:', JSON.stringify(sel));
  await shot(page, 's5-select-all');
  // 選んだ行を出力(getExportData)
  await page.getByRole('button', { name: '選んだ社員を出力' }).click();
  await page.waitForTimeout(300);
  const ex = await page.evaluate(() => {
    const e = window.__lastExport;
    return { rows: e.data.rows.length, levels: e.data.treeLevels?.length, picked: e.picked, cols: e.data.columns.map((c) => c.key).join(','), first: e.text.split('\n').slice(0, 4) };
  });
  console.log('出力:', JSON.stringify(ex));
  // 期待: scope view は 見せる行(当たった行と親)を全部、閉じた中も
  const exp2 = await page.evaluate(() => {
    const d = window.__grid.getExportData({ scope: 'view' });
    const no = d.columns.findIndex((c) => c.key === 'employeeNo');
    const sal = d.columns.findIndex((c) => c.key === 'salary');
    return { n: d.rows.length, sample: d.rows.slice(0, 5).map((r, i) => `${d.treeLevels[i]}:${r[0].text}:${r[no].text}:${r[sal].value}/${r[sal].text}`) };
  });
  console.log('view の出力:', JSON.stringify(exp2));
  // 絞り込みを外す
  await page.getByPlaceholder('グローバルフィルター').fill('');
  await page.waitForTimeout(800);
  await checkTree(page, '絞り込みを外した(前の開閉に戻る)');
  console.log('外した後の選択数', await page.evaluate(() => window.__grid.getSelectedRowCount()), 'ヘッダーの印', await page.evaluate(() => document.querySelector('.ssg-header-row .ssg-row-checkbox, .ssg-row-checkbox[aria-label*="すべて"]')?.getAttribute('data-state')));
  console.log('closedTreeRows 数', await page.evaluate(() => (window.__grid.getState().closedTreeRows ?? []).length), '手で閉じた係長は?', await page.evaluate((k) => (window.__grid.getState().closedTreeRows ?? []).includes(k), sec));
  await shot(page, 's5-unfiltered');
  // 絞り込み無しで全選択: 閉じた中の行も入るか
  await page.locator('.ssg-header-row .ssg-row-checkbox, .ssg-row-checkbox[aria-label*="すべて"]').first().click();
  await page.waitForTimeout(200);
  await page.locator('.ssg-header-row .ssg-row-checkbox, .ssg-row-checkbox[aria-label*="すべて"]').first().click();
  await page.waitForTimeout(200);
  console.log('絞り込み無しの全選択:', await page.evaluate(() => window.__grid.getSelectedRowCount()), '/', await page.evaluate(() => window.__rows.length));
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();