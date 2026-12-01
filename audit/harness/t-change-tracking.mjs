// 追加(1.8.0 / 変更の追跡): trackChanges の実ブラウザでの確かめ(`?s=basic&tc=1`。列の定義はハーネスの既定)。
//   - 印: 直したセルに `.ssg-body-cell--unsaved` と最後の子の `.ssg-unsaved-mark`(左上の 8px の三角)、行に `.ssg-body-row--unsaved`、
//     行番号に `.ssg-row-header-cell--unsaved`(左の点)、下部バーに「未保存 1 行・1 セル」。ツールチップと読み上げの説明。
//   - 描いたセルの印が getChanges() とずれないこと(どの手順の後も、描いているすべてのセルと行番号を照らし合わせる)。
//   - 元の値へ打ち直すと消える・元に戻す / やり直す・貼り付け・Delete・チェックボックス・フィルハンドル。
//   - 並べ替え・絞り込み・縦と横のスクロール(Solid 版の行の使い回しで、前の行の印が残らない)。
//   - 右クリックの「変更を取り消す」(セル / 行 / 選択範囲)と元に戻す、保存済みにする(送った内容だけ)、外からの差し替え、
//     revertChanges、trackChanges の切り替え、onChangesChange の回数、英語、Windows のハイコントラスト(Chromium だけ)。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/change-tracking-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, events, clearEvents, pasteText, scrollTo, SUPPORTS, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const undoKey = 'Control+z';
const redoKey = 'Control+y';

// 描いているセル・行番号と getChanges() を照らし合わせる(ずれた所を返す)。
const consistency = (page) =>
  page.evaluate(() => {
    const changes = window.__grid.getChanges();
    const expected = new Map(changes.rows.map((entry) => [String(entry.rowKey), new Set(entry.columnKeys)]));
    const problems = [];
    let cellsSeen = 0;
    let marked = 0;
    for (const element of document.querySelectorAll('.ssg-body-row .ssg-body-cell[data-ssg-col-key]')) {
      const row = element.closest('.ssg-body-row');
      const rowKey = row?.getAttribute('data-row-key');
      if (rowKey === null || rowKey === undefined) continue;
      cellsSeen += 1;
      const key = element.getAttribute('data-ssg-col-key');
      const want = expected.get(rowKey)?.has(key) ?? false;
      const has = element.classList.contains('ssg-body-cell--unsaved');
      const markCount = element.querySelectorAll(':scope > .ssg-unsaved-mark').length;
      if (has) marked += 1;
      if (want !== has) problems.push(`cell ${rowKey}/${key} want=${want} has=${has}`);
      if (has && (markCount !== 1 || !element.lastElementChild?.classList.contains('ssg-unsaved-mark'))) {
        problems.push(`mark ${rowKey}/${key} count=${markCount} last=${element.lastElementChild?.className}`);
      }
      if (!has && markCount > 0) problems.push(`stray mark ${rowKey}/${key}`);
    }
    for (const element of document.querySelectorAll('.ssg-body-row .ssg-row-header-cell')) {
      const rowKey = element.closest('.ssg-body-row')?.getAttribute('data-row-key');
      if (rowKey === null || rowKey === undefined) continue;
      const want = expected.has(rowKey);
      const has = element.classList.contains('ssg-row-header-cell--unsaved');
      if (want !== has) problems.push(`header ${rowKey} want=${want} has=${has}`);
    }
    for (const element of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
      const rowKey = element.getAttribute('data-row-key');
      const want = expected.has(rowKey);
      const has = element.classList.contains('ssg-body-row--unsaved');
      if (want !== has) problems.push(`row ${rowKey} want=${want} has=${has}`);
    }
    const chip = document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null;
    return { problems: problems.slice(0, 8), problemCount: problems.length, cellsSeen, marked, rowCount: changes.rowCount, cellCount: changes.cellCount, chip };
  });
const consistent = async (page, name) => {
  const state = await consistency(page);
  check(`${name}: 描いた印が getChanges() と同じ`, state.problemCount === 0 && state.cellsSeen > 0, state.problemCount ? state.problems : { cells: state.cellsSeen, marked: state.marked });
  return state;
};
const changesOf = (page) => page.evaluate(() => window.__grid.getChanges());
const keysOf = (changes) => changes.rows.map((entry) => `${String(entry.rowKey)}:${entry.columnKeys.join(',')}`);
const rowAt = (page, index) => page.evaluate((i) => window.__rows()[i], index);
const notified = async (page) => (await events(page, 'onChangesChange')).map((event) => event.payload);
const rowsChanges = async (page) => (await events(page, 'onRowsChange')).length;
// 打ち始めで開いて Enter で確定する(下へ動く)。
const typeInto = async (page, rowIndex, key, text) => {
  await cell(page, rowIndex, key).click();
  await waitIdle(page, 60);
  await page.keyboard.type(text);
  await waitIdle(page, 60);
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
};
const menuItems = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.ssg-menu-item')].map((element) => element.textContent?.trim() ?? ''));
const chooseMenu = async (page, label) => {
  const point = await page.evaluate((text) => {
    const item = [...document.querySelectorAll('.ssg-menu-item')].find((element) => element.textContent?.includes(text));
    if (!item) return null;
    const rect = item.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, label);
  if (!point) return false;
  await page.mouse.click(point.x, point.y);
  await waitIdle(page, 250);
  return true;
};

const { page, close, pageErrors } = await open('basic', { query: 'tc=1&n=500', viewport: { width: 1400, height: 800 } });
await waitIdle(page, 400);
await clearEvents(page);

// ── はじめ ──
{
  const state = await consistency(page);
  check('はじめ: 印も件数のチップも無い', state.marked === 0 && state.chip === null && state.rowCount === 0, state);
  check('はじめ: onChangesChange を呼ばない', (await notified(page)).length === 0);
}

// ── 編集で印・説明・形 ──
const name1 = (await rowAt(page, 1)).name;
await typeInto(page, 1, 'name', 'X');
{
  const state = await consistent(page, '品名を直した');
  check('品名を直した: 件数のチップ', state.chip === '未保存 1 行・1 セル', state.chip);
  check('品名を直した: onChangesChange は 1 回 {1, 1}', JSON.stringify(await notified(page)) === JSON.stringify([{ rowCount: 1, cellCount: 1 }]), await notified(page));
  const info = await cell(page, 1, 'name').evaluate((element) => {
    const mark = element.querySelector(':scope > .ssg-unsaved-mark');
    const cellRect = element.getBoundingClientRect();
    const markRect = mark?.getBoundingClientRect();
    const style = mark ? getComputedStyle(mark) : null;
    const header = element.closest('.ssg-body-row')?.parentElement?.closest('.ssg-root')?.querySelector(
      `.ssg-body-row[data-row-key="${element.closest('.ssg-body-row')?.getAttribute('data-row-key')}"] .ssg-row-header-cell`,
    );
    const dot = header ? getComputedStyle(header, '::before') : null;
    return {
      tip: element.getAttribute('data-ssg-tooltip'),
      desc: element.getAttribute('aria-description'),
      dx: markRect ? markRect.left - cellRect.left : null,
      dy: markRect ? markRect.top - cellRect.top : null,
      w: markRect?.width ?? null,
      h: markRect?.height ?? null,
      top: style?.borderTopColor ?? null,
      right: style?.borderRightColor ?? null,
      hidden: mark?.getAttribute('aria-hidden') ?? null,
      dotBg: dot?.backgroundColor ?? null,
      dotW: dot?.width ?? null,
      headerDesc: header?.getAttribute('aria-description') ?? null,
    };
  });
  check('品名を直した: ツールチップと読み上げの説明「未保存(変更前: …)」', info.tip === `未保存(変更前: ${name1})` && info.desc === info.tip, info);
  check('品名を直した: 三角はセルの左上の 8px(読み上げない)', Math.abs(info.dx) <= 1 && Math.abs(info.dy) <= 1 && Math.abs(info.w - 8) <= 0.5 && Math.abs(info.h - 8) <= 0.5 && info.hidden === 'true', info);
  check('品名を直した: 三角は塗りのある上の辺と透明な右の辺', info.top !== 'rgba(0, 0, 0, 0)' && info.top !== 'transparent' && /rgba\(\d+, \d+, \d+, 0\)|transparent/.test(info.right), info);
  check('品名を直した: 行番号の点(6px)と説明「未保存の変更あり」', info.dotBg !== null && info.dotBg !== 'rgba(0, 0, 0, 0)' && info.dotW === '6px' && info.headerDesc === '未保存の変更あり', info);
  await cell(page, 1, 'name').hover();
  await waitIdle(page, 700);
  const tooltip = await page.evaluate(() => document.querySelector('.ssg-tooltip.ssg-tooltip--visible')?.textContent ?? null);
  check('品名を直した: ポインタを乗せるとツールチップ', tooltip === `未保存(変更前: ${name1})`, tooltip);
  await page.mouse.move(5, 5);
}

await typeInto(page, 1, 'qty', '7');
{
  const state = await consistent(page, '同じ行の数量も直した');
  check('同じ行の数量も直した: 1 行・2 セル', state.chip === '未保存 1 行・2 セル', state.chip);
}
await typeInto(page, 1, 'name', name1);
{
  const state = await consistent(page, '品名を元の値へ打ち直した');
  check('品名を元の値へ打ち直した: 品名の三角が消える', keysOf(await changesOf(page)).join('|') === '2:qty' && state.chip === '未保存 1 行・1 セル', keysOf(await changesOf(page)));
}
await page.keyboard.press(undoKey);
await waitIdle(page, 200);
{
  await consistent(page, '元に戻す');
  check('元に戻す: 品名がまた未保存', keysOf(await changesOf(page)).join('|') === '2:name,qty', keysOf(await changesOf(page)));
}
await page.keyboard.press(redoKey);
await waitIdle(page, 200);
{
  await consistent(page, 'やり直す');
  check('やり直す: 品名の印が消える', keysOf(await changesOf(page)).join('|') === '2:qty', keysOf(await changesOf(page)));
}

// ── 貼り付け・Delete・チェックボックス ──
await cell(page, 3, 'name').click();
await waitIdle(page, 60);
await pasteText(page, 'a\t1\nb\t2');
await waitIdle(page, 200);
{
  const state = await consistent(page, '2×2 を貼った');
  check('2×2 を貼った: 3 行・5 セル', state.chip === '未保存 3 行・5 セル', state.chip);
}
await cell(page, 5, 'note').click();
await waitIdle(page, 60);
await page.keyboard.press('Delete');
await waitIdle(page, 200);
await consistent(page, 'Delete で消した');
check('Delete で消した: 備考が未保存', keysOf(await changesOf(page)).includes('6:note'), keysOf(await changesOf(page)));
const active6 = (await rowAt(page, 6)).active;
// チェックボックスのセルは押すと切り替わるので、隣のセルからキーで移って Space で切り替える。
await cell(page, 6, 'date').click();
await waitIdle(page, 60);
await page.keyboard.press('ArrowRight');
await waitIdle(page, 60);
await page.keyboard.press(' ');
await waitIdle(page, 200);
{
  await consistent(page, 'チェックボックスを Space で');
  const tip = await cell(page, 6, 'active').getAttribute('data-ssg-tooltip');
  check('チェックボックスを Space で: 説明は「オン / オフ」', tip === `未保存(変更前: ${active6 ? 'オン' : 'オフ'})`, tip);
}

// ── フィルハンドル(カテゴリを下へ 2 行コピー) ──
await page.evaluate(() => window.__setProps({ fillHandle: true }));
await waitIdle(page, 200);
await cell(page, 7, 'category').click();
await waitIdle(page, 100);
{
  const handle = await page.evaluate(() => {
    const element = document.querySelector('.ssg-fill-handle');
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const candidates = [[cx, cy], [cx - 3, cy - 3], [cx - 3, cy], [cx, cy - 3], [cx - 6, cy - 6]];
    return candidates.find(([x, y]) => document.elementFromPoint(x, y) === element) ?? null;
  });
  if (handle) {
    const target = await cell(page, 9, 'category').boundingBox();
    await page.mouse.move(handle[0], handle[1]);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
    await waitIdle(page, 80);
    await page.mouse.up();
    await waitIdle(page, 250);
  }
  const before = [(await rowAt(page, 8)).category, (await rowAt(page, 9)).category];
  await consistent(page, 'フィルハンドルで埋めた');
  const changes = keysOf(await changesOf(page));
  check('フィルハンドルで埋めた: 埋めたセルが未保存', handle !== null && changes.includes('9:category') && changes.includes('10:category'), { handle, changes, before });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__setProps({ fillHandle: false }));
  await waitIdle(page, 150);
}

// ── 並べ替え・絞り込み・縦と横のスクロール ──
const expectedKeys = keysOf(await changesOf(page));
await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'id', direction: 'desc' }] }));
await waitIdle(page, 300);
await scrollTo(page, 1e7);
await waitIdle(page, 300);
{
  await consistent(page, 'ID の降順で並べて末尾へ');
  check('並べ替え: getChanges() の中身は同じ(元のデータの順)', keysOf(await changesOf(page)).join('|') === expectedKeys.join('|'), keysOf(await changesOf(page)));
}
await page.evaluate(() => window.__grid.applyState({ sort: [] }));
await waitIdle(page, 300);
await scrollTo(page, 0);
await waitIdle(page, 200);
await consistent(page, '並べ替えを外して先頭へ');
await page.evaluate(() => window.__grid.applyState({ filters: { globalText: 'item-00000' } }));
await page.waitForFunction(() => window.__grid.getExportData({ scope: 'view' }).rows.length === 9, undefined, { timeout: 5000 }).catch(() => {});
await waitIdle(page, 200);
{
  await consistent(page, '全体フィルターで絞った');
  check('絞り込み: 隠れた行の変更も getChanges() に入る', keysOf(await changesOf(page)).join('|') === expectedKeys.join('|'), keysOf(await changesOf(page)));
}
await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }));
await page.waitForFunction(() => window.__grid.getExportData({ scope: 'view' }).rows.length === 500, undefined, { timeout: 5000 }).catch(() => {});
await waitIdle(page, 200);
// 少しずつ下へ(Solid 版は描く範囲から出た行の要素を入ってきた行に使い回す)→ 戻る。
{
  let worst = 0;
  for (let step = 1; step <= 12; step += 1) {
    await scrollTo(page, step * 37);
    await waitIdle(page, 60);
    const state = await consistency(page);
    worst = Math.max(worst, state.problemCount);
  }
  for (let step = 11; step >= 0; step -= 1) {
    await scrollTo(page, step * 37);
    await waitIdle(page, 60);
    const state = await consistency(page);
    worst = Math.max(worst, state.problemCount);
  }
  check('少しずつ縦にスクロールして戻る: どの位置でも印が getChanges() と同じ', worst === 0, worst);
  await scrollTo(page, 6000);
  await waitIdle(page, 200);
  await consistent(page, '遠くへスクロール(使い回した行に前の印が残らない)');
  await scrollTo(page, 0);
  await waitIdle(page, 200);
  await consistent(page, '先頭へ戻る');
  await scrollTo(page, undefined, 2000);
  await waitIdle(page, 200);
  await consistent(page, '横にスクロール');
  await scrollTo(page, undefined, 0);
  await waitIdle(page, 200);
  await consistent(page, '横を戻す');
}

// ── 右クリックの「変更を取り消す」 ──
await cell(page, 3, 'qty').click();
await waitIdle(page, 60);
await cell(page, 3, 'qty').click({ button: 'right' });
await waitIdle(page, 300);
{
  const items = await menuItems(page);
  check('未保存のセルの右クリック: 「このセルの変更を取り消す」「この行の変更を取り消す」が先頭', items[0] === 'このセルの変更を取り消す' && items[1] === 'この行の変更を取り消す', items);
  await clearEvents(page);
  const chose = await chooseMenu(page, 'このセルの変更を取り消す');
  await consistent(page, 'セルを取り消した');
  const changes = keysOf(await changesOf(page));
  check('セルを取り消した: 数量だけ戻り、onRowsChange は 1 回', chose && changes.includes('4:name') && !changes.some((key) => key.startsWith('4:') && key.includes('qty')) && (await rowsChanges(page)) === 1, { changes, n: await rowsChanges(page) });
  await page.keyboard.press(undoKey);
  await waitIdle(page, 200);
  check('セルを取り消した後の元に戻す: 数量がまた未保存', keysOf(await changesOf(page)).includes('4:name,qty'), keysOf(await changesOf(page)));
}
// 選択範囲(品名の 3〜5 行目)
await page.evaluate(() => {
  const col = window.__grid.getColIndex('name');
  window.__grid.selectRange({ start: { row: 3, col }, end: { row: 5, col } });
});
await waitIdle(page, 100);
await cell(page, 4, 'name').click({ button: 'right' });
await waitIdle(page, 300);
{
  const items = await menuItems(page);
  check('選択範囲の中の右クリック: 「選択範囲の変更を取り消す」', items.includes('選択範囲の変更を取り消す'), items);
  await chooseMenu(page, '選択範囲の変更を取り消す');
  await consistent(page, '選択範囲を取り消した');
  const changes = keysOf(await changesOf(page));
  check('選択範囲を取り消した: 範囲の品名だけ戻る(数量は残る)', !changes.some((key) => /^(4|5):.*name/.test(key)) && changes.includes('4:qty') && changes.includes('5:qty'), changes);
}
// 保存済みのセルでも、行にほかの未保存のセルがあれば行の項目だけ
await cell(page, 3, 'price').click({ button: 'right' });
await waitIdle(page, 300);
{
  const items = await menuItems(page);
  check('保存済みのセルの右クリック: 行の項目だけ', items[0] === 'この行の変更を取り消す' && !items.includes('このセルの変更を取り消す'), items);
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
}
await cell(page, 20, 'name').click({ button: 'right' });
await waitIdle(page, 300);
{
  const items = await menuItems(page);
  check('未保存の無い行の右クリック: 取り消す項目は無い', !items.some((item) => item.includes('取り消す')), items);
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
}

// ── 保存済みにする(送った内容だけ)・外からの差し替え・revertChanges ──
{
  const sent = await changesOf(page);
  await typeInto(page, 1, 'qty', '8');
  await page.evaluate((changes) => window.__grid.markChangesSaved(changes), sent);
  await waitIdle(page, 200);
  await consistent(page, '送った内容だけ保存済みにした');
  check('送った後に打ち直したセルだけ未保存のまま', keysOf(await changesOf(page)).join('|') === '2:qty', keysOf(await changesOf(page)));
  // 外からの差し替え: 直していない列は外の値、直した列は保存済みの値と比べ続ける。
  await page.evaluate(() => {
    const rows = window.__rows().map((row) => (row.id === 2 ? { ...row, price: 1, qty: 7 } : row));
    window.__setRows(rows);
  });
  await waitIdle(page, 200);
  await consistent(page, '外から単価と数量を差し替えた');
  check('外から差し替えた: 数量を保存済みの値(7)へ外から戻すと印が消える・単価は未保存にならない', keysOf(await changesOf(page)).length === 0, keysOf(await changesOf(page)));
  await typeInto(page, 0, 'name', 'P');
  await typeInto(page, 2, 'name', 'Q');
  await clearEvents(page);
  await page.evaluate(() => window.__grid.revertChanges());
  await waitIdle(page, 200);
  await consistent(page, 'すべて取り消した');
  check('すべて取り消した: 0 件・onRowsChange は 1 回', (await changesOf(page)).rowCount === 0 && (await rowsChanges(page)) === 1, await rowsChanges(page));
  await page.keyboard.press(undoKey);
  await waitIdle(page, 200);
  check('すべての取り消しを元に戻す: 2 行がまた未保存', (await changesOf(page)).rowCount === 2, keysOf(await changesOf(page)));
}

// ── 切り替え ──
await page.evaluate(() => window.__setProps({ trackChanges: false }));
await waitIdle(page, 250);
{
  const state = await page.evaluate(() => ({
    marks: document.querySelectorAll('.ssg-unsaved-mark, .ssg-body-cell--unsaved, .ssg-row-header-cell--unsaved, .ssg-body-row--unsaved').length,
    chip: document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null,
  }));
  check('trackChanges を外す: 印もチップも消える', state.marks === 0 && state.chip === null, state);
}
await page.evaluate(() => window.__setProps({ trackChanges: true }));
await waitIdle(page, 250);
await consistent(page, 'trackChanges を付け直す(控えは捨てている)');
check('付け直した直後は 0 件', (await changesOf(page)).rowCount === 0);

// ── Windows のハイコントラスト(Chromium だけ) ──
await typeInto(page, 1, 'name', 'HC');
if (SUPPORTS.emulateMedia && BROWSER === 'chromium') {
  await page.emulateMedia({ forcedColors: 'active' });
  await waitIdle(page, 150);
  const colors = await cell(page, 1, 'name').evaluate((element) => {
    const mark = element.querySelector(':scope > .ssg-unsaved-mark');
    const header = document.querySelector(`.ssg-body-row[data-row-key="${element.closest('.ssg-body-row')?.getAttribute('data-row-key')}"] .ssg-row-header-cell`);
    return {
      top: mark ? getComputedStyle(mark).borderTopColor : null,
      right: mark ? getComputedStyle(mark).borderRightColor : null,
      dot: header ? getComputedStyle(header, '::before').backgroundColor : null,
    };
  });
  check('ハイコントラスト: 三角は塗りのある上の辺と透明な右の辺・点も塗る', colors.top !== null && !/, 0\)$/.test(colors.top) && /, 0\)$|transparent/.test(colors.right) && colors.dot !== null && !/, 0\)$/.test(colors.dot), colors);
  await page.emulateMedia({ forcedColors: 'none' });
  await waitIdle(page, 100);
} else {
  skip('ハイコントラスト: 三角と点の色', 'forced-colors の模擬は Playwright の Chromium だけ');
}

await page.screenshot({ path: `${OUT}change-tracking-${FRAMEWORK}-${BROWSER}.png` });
check('ページの例外・想定外の警告なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3));
await close();

// ── 英語 ──
{
  const en = await open('basic', { query: 'tc=1&n=50&lang=en', viewport: { width: 1400, height: 800 } });
  await waitIdle(en.page, 400);
  await typeInto(en.page, 1, 'name', 'Bolt');
  const info = await en.page.evaluate(() => ({
    chip: document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null,
    tip: document.querySelector('.ssg-body-cell--unsaved')?.getAttribute('data-ssg-tooltip') ?? null,
    header: document.querySelector('.ssg-row-header-cell--unsaved')?.getAttribute('aria-description') ?? null,
  }));
  check('英語: チップ・説明', info.chip === 'Unsaved: 1 row, 1 cell' && info.tip === 'Unsaved (was item-000002)' && info.header === 'Has unsaved changes', info);
  check('英語: ページの例外・想定外の警告なし', unexpectedPageErrors(en.pageErrors).length === 0, unexpectedPageErrors(en.pageErrors).slice(0, 3));
  await en.close();
}

summary();