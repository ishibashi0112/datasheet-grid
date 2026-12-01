// 追加(1.9.0 / ツリーデータ): treeData の実ブラウザでの確かめ(`?s=tree`。親は shared.ts の harnessTreeParent = id から決める
//   4 段の木、木の列は名前、数量は aggFunc: 'sum'・単価は 'avg')。
//   - 描いた行の深さ(aria-level / data-ssg-tree-level)・字下げの幅・開閉の印・子を持つ行の集計が、どの手順の後も id から
//     求めた値と同じ(縦のスクロールの後も。Solid 版の行の使い回しで前の行の深さが残らない)。
//   - 印のクリック・Alt+Shift+↓ / ↑・閉じて隠れた行のアクティブセルは親へ・onTreeRowOpenChange・getState().closedTreeRows。
//   - 子を持つ行の集計のセルは編集を始めない・末端の行を直すと親の集計が変わる・コピーは集計値・エディタは字下げの右から。
//   - 並べ替えはきょうだいの中(getExportData の treeLevels で確かめる)・全体フィルターは当たった行とその下の行・そこまでの親(当たって
//     いない親は薄い文字。子を持つ行が当たったらその下も = 点検の後の Q1)・集計のセルの目印(Q2)・閉じた親の未保存の点(Q3)・外すと前の開閉に戻る・検索は閉じた親を開く・列幅の自動調整は字下げのぶん広い・CSV の treeIndent。
//   - 100 万行(1,000 の一番上の行から 4 段)で最初の描画・全部開く / 閉じる・revealRow の時間と、末尾の行まで見せられること。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/tree-data-<版>-<ブラウザ>.png。
import { open, check, summary, waitIdle, unexpectedPageErrors, events, clearEvents, scrollTo, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const centerRow = (page, key) => page.locator(`.ssg-center-pane .ssg-body-row[data-row-key="${key}"]`).first();
const centerCell = (page, key, column) => centerRow(page, key).locator(`.ssg-body-cell[data-ssg-col-key="${column}"]`).first();
const toggleOf = (page, key) => centerCell(page, key, 'name').locator('.ssg-tree-toggle').first();
const openEvents = async (page) => (await events(page, 'onTreeRowOpenChange')).map((event) => event.payload);
const closedRows = (page) => page.evaluate(() => window.__grid.getState().closedTreeRows ?? null);
const visibleKeys = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')].map((row) => Number(row.getAttribute('data-row-key'))));

// 描いている行の深さ・字下げ・印・集計を id と rows から求めた値と照らし合わせる(ずれた所を返す)。
const consistency = (page, { aggregates = true } = {}) =>
  page.evaluate(({ aggregates }) => {
    const rows = window.__rows();
    const byId = new Map(rows.map((row) => [row.id, row]));
    const children = new Map();
    for (const row of rows) {
      const parent = window.__treeParent(row.id);
      if (parent !== null && byId.has(parent)) {
        if (!children.has(parent)) children.set(parent, []);
        children.get(parent).push(row.id);
      }
    }
    // 末端の行の数量の合計(null は数えない)。
    const sumMemo = new Map();
    const leafSum = (id) => {
      if (sumMemo.has(id)) return sumMemo.get(id);
      const kids = children.get(id);
      let total = null;
      if (!kids) {
        const qty = byId.get(id)?.qty;
        total = typeof qty === 'number' ? qty : null;
      } else {
        for (const kid of kids) {
          const value = leafSum(kid);
          if (value !== null) total = (total ?? 0) + value;
        }
      }
      sumMemo.set(id, total);
      return total;
    };
    const problems = [];
    let seen = 0;
    const indentUnit = Number.parseFloat(getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-tree-indent')) || 16;
    for (const row of document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')) {
      const id = Number(row.getAttribute('data-row-key'));
      seen += 1;
      const level = window.__treeLevel(id);
      if (row.getAttribute('aria-level') !== String(level + 1)) problems.push(`aria-level ${id}: ${row.getAttribute('aria-level')} != ${level + 1}`);
      if (row.getAttribute('data-ssg-tree-level') !== String(level)) problems.push(`data-ssg-tree-level ${id}`);
      const nameCell = row.querySelector('.ssg-body-cell[data-ssg-col-key="name"]');
      if (!nameCell?.classList.contains('ssg-tree-cell')) problems.push(`tree-cell ${id}`);
      const indent = nameCell?.querySelector('.ssg-tree-indent');
      const width = indent ? indent.getBoundingClientRect().width : 0;
      if (Math.abs(width - level * indentUnit) > 0.6) problems.push(`indent ${id}: ${width} != ${level * indentUnit}`);
      const hasKids = children.has(id);
      const toggle = nameCell?.querySelector('.ssg-tree-toggle');
      if (hasKids !== (toggle !== null && toggle !== undefined)) problems.push(`toggle ${id}: ${hasKids}`);
      if (!hasKids && !nameCell?.querySelector('.ssg-tree-spacer')) problems.push(`spacer ${id}`);
      if (hasKids && row.getAttribute('aria-expanded') !== toggle?.getAttribute('aria-expanded')) problems.push(`expanded ${id}`);
      if (!hasKids && row.hasAttribute('aria-expanded')) problems.push(`stray expanded ${id}`);
      if (!nameCell?.textContent?.includes(byId.get(id)?.name ?? '?')) problems.push(`name ${id}`);
      if (hasKids && aggregates) {
        const qtyText = row.querySelector('.ssg-body-cell[data-ssg-col-key="qty"]')?.textContent?.replace(/[,\s]/g, '') ?? '';
        const expected = leafSum(id);
        if (qtyText !== (expected === null ? '' : String(expected))) problems.push(`qty ${id}: ${qtyText} != ${expected}`);
      }
    }
    return { problems: problems.slice(0, 8), problemCount: problems.length, seen };
  }, { aggregates });
const consistent = async (page, name, options) => {
  const state = await consistency(page, options);
  check(`${name}: 描いた行の深さ・字下げ・印・集計が id と同じ`, state.problemCount === 0 && state.seen > 0, state.problemCount ? state.problems : { rows: state.seen });
  return state;
};

const { page, close, pageErrors } = await open('tree', { query: 'n=500', viewport: { width: 1400, height: 800 } });
await waitIdle(page, 400);
await clearEvents(page);

// ── 描画と読み上げ ──
{
  const info = await page.evaluate(() => ({
    treegrid: document.querySelectorAll('.ssg-root [role="treegrid"]').length,
    grid: document.querySelectorAll('.ssg-root [role="grid"]').length,
    first: (() => {
      const row = document.querySelector('.ssg-center-pane .ssg-body-row[data-row-key="1"]');
      return row ? { level: row.getAttribute('aria-level'), expanded: row.getAttribute('aria-expanded'), pos: row.getAttribute('aria-posinset'), size: row.getAttribute('aria-setsize') } : null;
    })(),
    toggle: (() => {
      const toggle = document.querySelector('.ssg-center-pane .ssg-body-row[data-row-key="1"] .ssg-tree-toggle');
      return toggle ? { label: toggle.getAttribute('aria-label'), tabindex: toggle.getAttribute('tabindex'), expanded: toggle.getAttribute('aria-expanded') } : null;
    })(),
  }));
  check('描画: 本体は treegrid(grid は無い)', info.treegrid === 1 && info.grid === 0, info);
  check('描画: 一番上の行は aria-level 1・開いている・きょうだいの 1 / 1', JSON.stringify(info.first) === JSON.stringify({ level: '1', expanded: 'true', pos: '1', size: '1' }), info.first);
  check('描画: 開閉の印は「item-000001 を閉じる」・Tab に入れない', info.toggle?.label === 'item-000001 を閉じる' && info.toggle?.tabindex === '-1' && info.toggle?.expanded === 'true', info.toggle);
  await consistent(page, 'はじめ');
  check('はじめ: onTreeRowOpenChange を呼ばない', (await openEvents(page)).length === 0);
}

// ── 印のクリックで閉じる / 開く(11 は下が少し隠れた行 = 押してもアクティブセルを見せるスクロールで印がずれない) ──
{
  const activeBefore = await page.evaluate(() => window.__grid.getActiveCell());
  await toggleOf(page, 11).click();
  await waitIdle(page, 300);
  const keys = await visibleKeys(page);
  check('印で閉じる: 子の 12〜20 が消える', !keys.some((key) => key >= 12 && key <= 20) && keys.includes(11) && keys.includes(21), keys.slice(0, 16));
  check('印で閉じる: onTreeRowOpenChange {11, false}・closedTreeRows [11]', JSON.stringify(await openEvents(page)) === JSON.stringify([{ rowKey: 11, open: false }]) && JSON.stringify(await closedRows(page)) === '[11]', { events: await openEvents(page), closed: await closedRows(page) });
  check('印で閉じる: アクティブセルは動かない(展開行の印と同じ)', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())) === JSON.stringify(activeBefore), activeBefore);
  await consistent(page, '印で閉じた');
  await toggleOf(page, 11).click();
  await waitIdle(page, 300);
  check('印で開く: 子が戻り、closedTreeRows は空', (await visibleKeys(page)).includes(12) && JSON.stringify(await closedRows(page)) === '[]', await closedRows(page));
  await clearEvents(page);
}

// ── キー: 木の列のセルで Alt+Shift+↑ / ↓、ほかの列では開閉しない ──
{
  await centerCell(page, 21, 'name').click();
  await waitIdle(page, 80);
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await waitIdle(page, 300);
  check('Alt+Shift+↑: 21 を閉じる', !(await visibleKeys(page)).includes(22) && JSON.stringify(await openEvents(page)) === JSON.stringify([{ rowKey: 21, open: false }]), await openEvents(page));
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await waitIdle(page, 300);
  check('Alt+Shift+↓: 21 を開く', (await visibleKeys(page)).includes(22), await visibleKeys(page));
  await centerCell(page, 21, 'price').click();
  await waitIdle(page, 80);
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await waitIdle(page, 300);
  check('Alt+Shift+↑: 単価の列では閉じない', (await visibleKeys(page)).includes(22), await openEvents(page));
  await clearEvents(page);
}

// ── 閉じて隠れた行のアクティブセルは閉じた親へ ──
{
  await centerCell(page, 25, 'note').click();
  await waitIdle(page, 80);
  await page.evaluate(() => window.__grid.setTreeRowOpen(21, false));
  await waitIdle(page, 300);
  const active = await page.evaluate(() => {
    const cellRef = window.__grid.getActiveCell();
    const row = document.querySelector(`.ssg-center-pane .ssg-body-row[data-row-index="${cellRef?.row}"]`);
    return { key: row?.getAttribute('data-row-key') ?? null, col: cellRef?.col ?? null };
  });
  check('閉じて隠れた行のアクティブセルは閉じた親(21)へ', active.key === '21', active);
  await page.evaluate(() => window.__grid.setTreeRowOpen(21, true));
  await waitIdle(page, 300);
  await clearEvents(page);
}

// ── 集計のセルは読み取り専用・末端を直すと親が変わる・コピーは集計値・エディタは字下げの右 ──
{
  await centerCell(page, 21, 'qty').dblclick();
  await waitIdle(page, 200);
  check('子を持つ行(21)の数量はダブルクリックで編集を始めない', (await page.locator('.ssg-cell-editor').count()) === 0);
  await page.keyboard.press('Escape');
  await centerCell(page, 21, 'qty').click();
  await waitIdle(page, 60);
  await page.keyboard.press('ControlOrMeta+c');
  await waitIdle(page, 150);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const expected21 = await page.evaluate(() => {
    const rows = window.__rows();
    let total = 0;
    for (const row of rows) if (window.__treeParent(row.id) === 21 && typeof row.qty === 'number') total += row.qty;
    return total;
  });
  check('子を持つ行の集計のセルのコピーは集計値', copied.replace(/,/g, '') === String(expected21), { copied, expected21 });
  // 末端の行(22。深さ 2)の名前のエディタは字下げ 2 つと印の右から。
  await centerCell(page, 22, 'name').dblclick();
  await waitIdle(page, 200);
  const rects = await page.evaluate(() => {
    const editor = document.querySelector('.ssg-cell-editor');
    const nameCell = document.querySelector('.ssg-center-pane .ssg-body-row[data-row-key="22"] .ssg-body-cell[data-ssg-col-key="name"]');
    const spacer = nameCell?.querySelector('.ssg-tree-spacer');
    const e = editor?.getBoundingClientRect();
    const c = nameCell?.getBoundingClientRect();
    return e && c ? { editorLeft: e.left, editorRight: e.right, cellLeft: c.left, cellRight: c.right, spacerRight: spacer?.getBoundingClientRect().right ?? null } : null;
  });
  check(
    '木の列のエディタは字下げと印の右から始まり、右端はセルと同じ',
    rects !== null && rects.editorLeft >= rects.cellLeft + 32 && Math.abs(rects.editorRight - rects.cellRight) <= 1.5,
    rects,
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  await centerCell(page, 22, 'qty').dblclick();
  await waitIdle(page, 200);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('1000');
  await page.keyboard.press('Enter');
  await waitIdle(page, 300);
  const qty22 = await page.evaluate(() => window.__rows().find((row) => row.id === 22)?.qty);
  check('末端の行(22)の数量を 1000 に', qty22 === 1000, qty22);
  await consistent(page, '末端の行を直した(親の集計が変わる)');
}

// ── 並べ替え: きょうだいの中で、子を持つ行は集計値 ──
{
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await waitIdle(page, 400);
  const problems = await page.evaluate(() => {
    const data = window.__grid.getExportData({ scope: 'view' });
    const qtyAt = data.columns.findIndex((column) => column.key === 'qty');
    const levels = data.treeLevels ?? [];
    const out = [];
    // 深さごとに直前のきょうだいの値を覚え、降順(null は最後)になっているかを見る。
    const lastAt = [];
    for (let i = 0; i < data.rows.length; i += 1) {
      const level = levels[i];
      lastAt.length = level + 1;
      const value = data.rows[i][qtyAt]?.value;
      const v = typeof value === 'number' ? value : null;
      const previous = lastAt[level];
      if (previous !== undefined && previous !== 'none') {
        if (previous === null && v !== null) out.push(`row ${i}: 空の後に値`);
        else if (previous !== null && v !== null && v > previous) out.push(`row ${i}: ${v} > ${previous}`);
      }
      lastAt[level] = v;
    }
    return { out: out.slice(0, 5), count: out.length, rows: data.rows.length, hasLevels: levels.length === data.rows.length };
  });
  check('数量の降順: どのきょうだいも降順(子を持つ行は集計値。getExportData の treeLevels)', problems.count === 0 && problems.hasLevels && problems.rows === 500, problems);
  await consistent(page, '数量の降順');
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await waitIdle(page, 300);
}

// ── 全体フィルター: 当たった行とそこまでの親 ──
{
  await page.evaluate(() => window.__grid.setTreeRowOpen(11, false));
  await waitIdle(page, 200);
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: 'item-000123', columnFilters: {} } }));
  await page.waitForFunction(() => document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]').length === 4, null, { timeout: 5000 }).catch(() => {});
  const info = await page.evaluate(() =>
    [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')].map((row) => ({
      key: row.getAttribute('data-row-key'),
      unmatched: row.classList.contains('ssg-body-row--tree-unmatched'),
      color: getComputedStyle(row.querySelector('.ssg-body-cell[data-ssg-col-key="name"]')).color,
    })),
  );
  const keys = info.map((entry) => entry.key).join(',');
  check('「item-000123」で絞る: 1 → 101 → 121 → 123 だけ', keys === '1,101,121,123', keys);
  check(
    '当たっていない親は .ssg-body-row--tree-unmatched で文字の色が違う',
    info.slice(0, 3).every((entry) => entry.unmatched) && info[3]?.unmatched === false && info[0]?.color !== info[3]?.color,
    info,
  );
  // 子を持つ行の集計は絞り込んだ後の末端の行(当たった 123 だけ)。
  const qtys = await page.evaluate(() =>
    ['1', '101', '121', '123'].map((key) => document.querySelector(`.ssg-center-pane .ssg-body-row[data-row-key="${key}"] .ssg-body-cell[data-ssg-col-key="qty"]`)?.textContent?.replace(/[,\s]/g, '') ?? null),
  );
  check('絞り込んだ: 親の集計は当たった末端の行(123)だけ', qtys.slice(0, 3).every((value) => value === qtys[3]) && qtys[3] !== '', qtys);
  await consistent(page, '絞り込んだ', { aggregates: false });
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForFunction(() => document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key="21"]').length > 0, null, { timeout: 5000 }).catch(() => {});
  await waitIdle(page, 200);
  check('絞り込みを外すと前の開閉に戻る(11 は閉じたまま)', !(await visibleKeys(page)).includes(12) && JSON.stringify(await closedRows(page)) === '[11]', await closedRows(page));
  await page.evaluate(() => window.__grid.expandAllTreeRows());
  await waitIdle(page, 300);
  await clearEvents(page);
}

// ── 全体フィルター(実アプリの点検の後 Q1 = 案 A): 子を持つ行が当たると、その下の行もすべて当たった行として出す ──
{
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: 'item-000121', columnFilters: {} } }));
  await page.waitForFunction(() => document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]').length === 12, null, { timeout: 5000 }).catch(() => {});
  await waitIdle(page, 200);
  const info = await page.evaluate(() =>
    [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')].map((row) => ({
      key: Number(row.getAttribute('data-row-key')),
      unmatched: row.classList.contains('ssg-body-row--tree-unmatched'),
      qty: row.querySelector('.ssg-body-cell[data-ssg-col-key="qty"]')?.textContent?.replace(/[,\s]/g, '') ?? '',
    })),
  );
  const keys = info.map((entry) => entry.key).join(',');
  check('「item-000121」で絞る: 1 → 101 → 121 と、121 の下の 122〜130 も出す', keys === '1,101,121,122,123,124,125,126,127,128,129,130', keys);
  check(
    '当たった親の下の行は当たった行(薄い文字は当たっていない 1 と 101 だけ)',
    info.filter((entry) => entry.unmatched).map((entry) => entry.key).join(',') === '1,101',
    info.map((entry) => [entry.key, entry.unmatched]),
  );
  const leafSum = info.filter((entry) => entry.key > 121).reduce((sum, entry) => sum + Number(entry.qty || 0), 0);
  const byKey = new Map(info.map((entry) => [entry.key, entry.qty]));
  check(
    '当たった親(121)の集計は下の行の合計のまま、上の親(101 / 1)も同じ値',
    byKey.get(121) === String(leafSum) && byKey.get(101) === String(leafSum) && byKey.get(1) === String(leafSum),
    { leafSum, q121: byKey.get(121), q101: byKey.get(101), q1: byKey.get(1) },
  );
  const filtered = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
  check('絞り込んだ行のエクスポート(view)も 12 行', filtered === 12, filtered);
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForFunction(() => document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key="21"]').length > 0, null, { timeout: 5000 }).catch(() => {});
  await waitIdle(page, 200);
  await clearEvents(page);
}

// ── 集計のセルの目印(Q2 = 案 A): 子を持つ行の aggFunc の列だけに .ssg-body-cell--tree-aggregate ──
{
  await scrollTo(page, 0);
  await waitIdle(page, 200);
  const marks = await page.evaluate(() => {
    const cell = (key, column) => document.querySelector(`.ssg-center-pane .ssg-body-row[data-row-key="${key}"] .ssg-body-cell[data-ssg-col-key="${column}"]`);
    const has = (key, column) => cell(key, column)?.classList.contains('ssg-body-cell--tree-aggregate') ?? null;
    return { parentQty: has(1, 'qty'), parentName: has(1, 'name'), leafQty: has(2, 'qty'), bg: [getComputedStyle(cell(1, 'qty')).backgroundColor, getComputedStyle(cell(2, 'qty')).backgroundColor] };
  });
  check(
    '集計のセルに目印のクラス(木の列と末端の行には付けない。見た目は変えない)',
    marks.parentQty === true && marks.parentName === false && marks.leafQty === false,
    marks,
  );
}

// ── 閉じた親の中の未保存(Q3 = 案 A): 閉じた親の行番号にも点と読み上げ、開くと直した行へ戻る ──
{
  await page.evaluate(() => window.__setProps({ trackChanges: true }));
  await waitIdle(page, 200);
  await page.evaluate(() => window.__grid.applyRows((rows) => rows.map((row) => (row.id === 13 ? { ...row, qty: (row.qty ?? 0) + 7 } : row))));
  await waitIdle(page, 200);
  const headers = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.ssg-body-row[data-row-key] .ssg-row-header-cell--unsaved')].map((element) => ({
        key: Number(element.closest('.ssg-body-row')?.getAttribute('data-row-key')),
        desc: element.getAttribute('aria-description') ?? '',
      })),
    );
  const open = await headers();
  check('直した行(13)の行番号に点', open.length === 1 && open[0]?.key === 13, open);
  await page.evaluate(() => window.__grid.setTreeRowOpen(11, false));
  await waitIdle(page, 200);
  const closed121 = await headers();
  check(
    '11 を閉じる: 閉じた親(11)の行番号に点と「閉じた中に未保存の変更あり」',
    closed121.length === 1 && closed121[0]?.key === 11 && closed121[0].desc.includes('閉じた中に未保存の変更あり'),
    closed121,
  );
  await page.evaluate(() => window.__grid.setTreeRowOpen(1, false));
  await waitIdle(page, 200);
  const closed101 = await headers();
  check('上の 1 も閉じる: 見えている一番上の閉じた親(1)に点', closed101.length === 1 && closed101[0]?.key === 1, closed101);
  await page.evaluate(() => window.__grid.expandAllTreeRows());
  await waitIdle(page, 200);
  const reopened = await headers();
  check('開くと点は直した行(13)へ戻る', reopened.length === 1 && reopened[0]?.key === 13 && !reopened[0].desc.includes('閉じた中'), reopened);
  await page.evaluate(() => window.__grid.revertChanges());
  await page.evaluate(() => window.__setProps({ trackChanges: false }));
  await waitIdle(page, 200);
  check('取り消して trackChanges を外すと点は無い', (await headers()).length === 0, await headers());
  await clearEvents(page);
}

// ── 検索: 閉じた中の行に当たり、移るときに親を開く ──
{
  await page.evaluate(() => window.__grid.collapseAllTreeRows());
  await waitIdle(page, 300);
  check('全部閉じる: 一番上の行だけ・onTreeRowOpenChange は呼ばない', JSON.stringify(await visibleKeys(page)) === '[1]' && (await openEvents(page)).length === 0, await visibleKeys(page));
  await page.evaluate(() => window.__setProps({ find: true }));
  await waitIdle(page, 200);
  await page.evaluate(() => window.__grid.openFind('item-000255'));
  await page.waitForFunction(() => document.querySelector('.ssg-find-mark') !== null, null, { timeout: 5000 }).catch(() => {});
  await waitIdle(page, 200);
  const mark = await page.evaluate(() => document.querySelector('.ssg-find-mark')?.closest('.ssg-body-row')?.getAttribute('data-row-key') ?? null);
  check('検索: 255 に移り、その行に印', mark === '255', mark);
  check('検索: 親の 1 → 201 → 251 を上から開く', JSON.stringify(await openEvents(page)) === JSON.stringify([{ rowKey: 1, open: true }, { rowKey: 201, open: true }, { rowKey: 251, open: true }]), await openEvents(page));
  await consistent(page, '検索で開いた');
  await page.evaluate(() => window.__grid.closeFind());
  await page.evaluate(() => window.__grid.expandAllTreeRows());
  await waitIdle(page, 300);
}

// ── 縦のスクロール(行の使い回しで深さが残らない) ──
for (const top of [2000, 6000, 12000, 3000, 0]) {
  await scrollTo(page, top);
  await waitIdle(page, 200);
  const state = await consistency(page);
  check(`スクロール ${top}px: 描いた行が id と同じ`, state.problemCount === 0 && state.seen > 0, state.problemCount ? state.problems : { rows: state.seen });
}

// ── 列幅の自動調整(名前の列の境目のダブルクリック)は字下げと印のぶん広い ──
{
  const before = await page.evaluate(() => document.querySelector('.ssg-header-cell[data-ssg-col-key="name"]')?.getBoundingClientRect().width ?? 0);
  const handle = page.locator('.ssg-header-cell[data-ssg-col-key="name"] .ssg-header-resize').first();
  await handle.dblclick();
  await waitIdle(page, 400);
  const info = await page.evaluate(() => {
    const header = document.querySelector('.ssg-header-cell[data-ssg-col-key="name"]');
    // 見えている行で一番深い行の名前の文字の右端が、セルの中に収まっているか。
    let clipped = 0;
    for (const nameCell of document.querySelectorAll('.ssg-center-pane .ssg-body-row .ssg-body-cell[data-ssg-col-key="name"]')) {
      const value = nameCell.querySelector('.ssg-cell-value');
      if (value && value.scrollWidth > value.clientWidth + 1) clipped += 1;
    }
    return { width: header?.getBoundingClientRect().width ?? 0, clipped };
  });
  check('列幅の自動調整: 名前が「…」で切れない(字下げと印のぶんを足す)', info.clipped === 0 && info.width > 0, { before, ...info });
}

// ── CSV の treeIndent ──
{
  const csv = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: '-' }).split('\r\n').slice(1, 4));
  check('CSV の treeIndent: 深さの数だけ前に入る', csv[0]?.includes(',item-000001,') && csv[1]?.includes(',-item-000002,'), csv);
}

await page.screenshot({ path: `${OUT}tree-data-${FRAMEWORK}-${BROWSER}.png` });
check('ページの例外・想定外の警告なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3));
await close();

// ── 100 万行(一番上の行 1,000 から 4 段)──
{
  const started = Date.now();
  const big = await open('tree', { query: 'n=1000000&td=0', viewport: { width: 1400, height: 800 } });
  const loadMs = Date.now() - started;
  await waitIdle(big.page, 600);
  const count = await big.page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
  const tops = await big.page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')];
    const sc = document.querySelector('.ssg-scroll-container');
    return { keys: rows.slice(0, 3).map((row) => row.getAttribute('data-row-key')), allTop: rows.every((row) => row.getAttribute('aria-level') === '1'), height: sc.scrollHeight };
  });
  check(
    '100 万行: 開く深さ 0 で一番上の 1,000 行だけ見せる(エクスポートは全部)',
    tops.allTop && tops.keys.join(',') === '1,1001,2001' && tops.height < 1001 * 40 && count === 1_000_000,
    { ...tops, count, loadMs },
  );
  const time = async (label, fn) => {
    const ms = await big.page.evaluate(async (source) => {
      const run = new Function(`return (${source})()`);
      const t0 = performance.now();
      run();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return performance.now() - t0;
    }, fn.toString());
    console.log(`INFO 100 万行: ${label} ${Math.round(ms)}ms`);
    return ms;
  };
  const expandMs = await time('全部開く', () => window.__grid.expandAllTreeRows());
  const collapseMs = await time('全部閉じる', () => window.__grid.collapseAllTreeRows());
  const revealMs = await time('revealRow(999,999)', () => window.__grid.revealRow(999_999));
  await waitIdle(big.page, 400);
  const shown = await big.page.evaluate(() => {
    const row = document.querySelector('.ssg-center-pane .ssg-body-row[data-row-key="999999"]');
    const sc = document.querySelector('.ssg-scroll-container')?.getBoundingClientRect();
    const r = row?.getBoundingClientRect();
    return r && sc ? { inView: r.top >= sc.top && r.bottom <= sc.bottom + 1, level: row.getAttribute('aria-level') } : null;
  });
  check('100 万行: revealRow(999,999) で親を開いてその行が見える(深さ 4)', shown?.inView === true && shown.level === '4', shown);
  const state = await consistency(big.page);
  check('100 万行: 描いた行が id と同じ', state.problemCount === 0 && state.seen > 0, state.problemCount ? state.problems : { rows: state.seen });
  check('100 万行: 全部開く / 閉じる / revealRow はそれぞれ 3 秒未満(開発ビルド)', expandMs < 3000 && collapseMs < 3000 && revealMs < 3000, { expandMs, collapseMs, revealMs });
  check('100 万行: ページの例外・想定外の警告なし', unexpectedPageErrors(big.pageErrors).length === 0, unexpectedPageErrors(big.pageErrors).slice(0, 3));
  await big.close();
}

summary();