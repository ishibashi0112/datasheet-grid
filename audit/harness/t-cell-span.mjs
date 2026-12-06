// 追加(1.16.0): セルの結合(列の spanRows / colSpan)の実ブラウザでの確かめ。
//   ?s=basic に __setRows / __setColumns で結合する列を足す: カテゴリ(category)は 4 行ずつ同じ値(spanRows: true)、
//   有効(active)は 3 行ずつ(spanRows: true のチェックボックス)、備考(note)は id が 10 の倍数の行だけ 2 列(colSpan。右のスコアまで)。
//   描き方(高さと幅・隠れるセルを描かない・aria-rowspan / aria-colspan・文字の箱・縦のスクロールで文字が留まる・窓より上から続く結合)/
//   押す・範囲・キー(入った行を覚える)/ 編集・貼り付け・Delete・チェックボックスはすべての行へ 1 回で書き、元に戻すも 1 回 /
//   コピーは行ごと・書式つきは rowspan / 並べ替え・絞り込みで結び直す / getExportData の cellSpans / 検索は 1 つと数える /
//   ホバーの色を塗らない / ページの境で切れる / 行のドラッグの間は外す / 結合を外すと 1.15.0 と同じ描き方。
//   React 版と Solid 版(SSG_AUDIT_FRAMEWORK=solid)の両方で回す。スクリーンショットは .out/cell-span-*.png。
import { open, check, summary, OUT, FRAMEWORK, BROWSER, unexpectedPageErrors, waitIdle, focusGrid, pasteText, scrollTo } from './pw.mjs';

const tag = `${FRAMEWORK}-${BROWSER}`;
const CATS = ['果物', '野菜', '肉'];

// 結合の列を付ける(行は 4 行ずつ同じカテゴリ・3 行ずつ同じ有効、70〜129 行目は長い結合 = カテゴリ「長期」)。
const setupSpans = (page, { n = 200, longRun = true } = {}) =>
  page.evaluate(
    ({ n, longRun, cats }) => {
      const rows = window.__makeRows(n, 1).map((row, i) => ({
        ...row,
        category: longRun && i >= 70 && i < 130 ? '長期' : cats[Math.floor(i / 4) % cats.length],
        active: Math.floor(i / 3) % 2 === 0,
      }));
      window.__setRows(rows);
      window.__setColumns(
        window.__columns().map((column) => {
          // カテゴリは文字のエディタに(ハーネスの列は選択のエディタ)。
          if (column.key === 'category') return { ...column, spanRows: true, editor: undefined };
          if (column.key === 'active') return { ...column, spanRows: true };
          if (column.key === 'note') return { ...column, colSpan: ({ row }) => (row.id % 10 === 0 ? 2 : 1) };
          if (column.key === 'id') return { ...column, editable: false };
          return column;
        }),
      );
    },
    { n, longRun, cats: CATS },
  );

// 描いたセル(結合の数と、その行に描いた / 描かないセル)。
const readCell = (page, rowIndex, key) =>
  page.evaluate(
    ({ rowIndex, key }) => {
      const cells = [...document.querySelectorAll(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`)];
      const cell = cells[0];
      if (!cell) return { count: 0 };
      const rect = cell.getBoundingClientRect();
      const content = cell.querySelector('.ssg-cell-span-content');
      const contentRect = content?.getBoundingClientRect();
      return {
        count: cells.length,
        spanned: cell.classList.contains('ssg-body-cell--spanned'),
        rowSpan: cell.getAttribute('aria-rowspan'),
        colSpan: cell.getAttribute('aria-colspan'),
        dataRowSpan: cell.getAttribute('data-ssg-row-span'),
        dataColSpan: cell.getAttribute('data-ssg-col-span'),
        height: Math.round(rect.height),
        width: Math.round(rect.width),
        top: Math.round(rect.top),
        text: (cell.textContent ?? '').trim(),
        contentTop: contentRect ? Math.round(contentRect.top) : null,
        contentText: (content?.textContent ?? '').trim(),
        hovered: cell.classList.contains('ssg-body-cell--row-hovered'),
      };
    },
    { rowIndex, key },
  );
const rowHeight = (page) =>
  page.evaluate(() => Math.round(document.querySelector('.ssg-center-pane .ssg-body-row[data-row-index="5"]')?.getBoundingClientRect().height ?? 0));
const headerBottom = (page) => page.evaluate(() => Math.round(document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().bottom ?? 0));
const colIndex = (page, key) => page.evaluate((k) => window.__grid.getColIndex(k), key);
const activeCell = (page) => page.evaluate(() => window.__grid.getActiveCell());
// セルの範囲の行(上と下)。
const selection = (page) =>
  page.evaluate(() => {
    const sel = window.__grid.getSelection();
    if (sel?.type !== 'cell') return null;
    const { start, end } = sel.range;
    return { top: Math.min(start.row, end.row), bottom: Math.max(start.row, end.row) };
  });
const rowsOf = (page, from, to, key) => page.evaluate(({ from, to, key }) => window.__rows().slice(from, to).map((row) => row[key]), { from, to, key });
const rowsChanges = (page) => page.evaluate(() => window.__events.filter((e) => e.type === 'onRowsChange').length);
const clickCellAt = async (page, rowIndex, key, offsetRows = 0) => {
  // 結合のセルは上の行の要素なので、行の番号ぶん下を押す(offsetRows 行目の真ん中)。
  const info = await readCell(page, rowIndex, key);
  const box = await page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`).first().boundingBox();
  const h = await rowHeight(page);
  await page.mouse.click(box.x + Math.min(box.width / 2, 40), box.y + h * offsetRows + h / 2);
  await waitIdle(page, 120);
  return info;
};
const spansNow = (page) => page.evaluate(() => window.__grid.getExportData({ includeCellSpans: true }).cellSpans);

// ── 描き方・選択・キー・書き込み ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=200', viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => window.__setProps({ enableRowSelection: false }));
  await setupSpans(page);
  await waitIdle(page, 300);
  const h = await rowHeight(page);

  const cat0 = await readCell(page, 0, 'category');
  check(
    '描き方: 4 行の結合は始まりの行のセル 1 つ(高さ 4 行・aria-rowspan 4・data-ssg-row-span 4・.ssg-body-cell--spanned)',
    cat0.count === 1 && cat0.spanned && cat0.rowSpan === '4' && cat0.dataRowSpan === '4' && Math.abs(cat0.height - h * 4) <= 1,
    { cat0, h },
  );
  const covered = await Promise.all([1, 2, 3].map((i) => readCell(page, i, 'category')));
  check('描き方: 結合で隠れる行(1〜3)のカテゴリのセルは描かない', covered.every((c) => c.count === 0), covered.map((c) => c.count));
  check('描き方: 文字は .ssg-cell-span-content の中で結合の上に置く', cat0.contentText === '果物' && cat0.contentTop !== null && Math.abs(cat0.contentTop - cat0.top) <= 1, cat0);
  const next = await readCell(page, 4, 'category');
  check('描き方: 次の値の結合は 4 行目から', next.count === 1 && next.rowSpan === '4' && next.text === '野菜', next);
  const note9 = await readCell(page, 9, 'note');
  const score9 = await readCell(page, 9, 'score');
  const note8 = await readCell(page, 8, 'note');
  const score8 = await readCell(page, 8, 'score');
  check(
    '描き方: colSpan 2 の備考は右のスコアの幅まで(aria-colspan 2)・その行のスコアは描かない',
    note9.colSpan === '2' && note9.dataColSpan === '2' && score9.count === 0 && Math.abs(note9.width - (note8.width + score8.width)) <= 1,
    { note9, score9: score9.count, note8: note8.width, score8: score8.width },
  );
  const plain = await readCell(page, 0, 'name');
  check('描き方: 結合しない列のセルには印も属性も付かない', plain.count === 1 && !plain.spanned && plain.rowSpan === null && plain.colSpan === null, plain);
  const ariaRows = await page.evaluate(() => document.querySelector('[role="grid"]')?.getAttribute('aria-rowcount'));
  check('読み上げ: aria-rowcount は結合で変わらない(200 行 + 見出し)', ariaRows === '201', ariaRows);
  await page.screenshot({ path: `${OUT}cell-span-${tag}-top.png` });

  // 縦のスクロール: 結合の途中で止めると、文字は見えている所の一番上(列見出しの下)に留まる。
  await scrollTo(page, Math.round(h * 1.5));
  await waitIdle(page, 200);
  const stuck = await readCell(page, 0, 'category');
  const hb = await headerBottom(page);
  check('スクロール: 結合の途中で止めると文字は列見出しのすぐ下に留まる(sticky)', stuck.contentTop !== null && Math.abs(stuck.contentTop - hb) <= 2 && stuck.top < hb, { stuck, hb });

  // 窓より上から続く長い結合(70〜129 行目): 100 行目あたりまでスクロールしても 1 つのセルで、文字が見える。
  await scrollTo(page, h * 100);
  await waitIdle(page, 300);
  const long = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="category"]')].filter((c) => (c.textContent ?? '').includes('長期'));
    const header = document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().bottom ?? 0;
    return cells.map((c) => {
      const content = c.querySelector('.ssg-cell-span-content');
      return {
        row: c.closest('.ssg-body-row')?.getAttribute('data-row-index'),
        span: c.getAttribute('aria-rowspan'),
        contentTop: Math.round(content?.getBoundingClientRect().top ?? -1),
        header: Math.round(header),
        visible: c.getBoundingClientRect().bottom > header,
      };
    });
  });
  check(
    '窓より上から続く結合: 描くのは 1 つ・文字は列見出しのすぐ下・aria-rowspan は 60',
    long.length === 1 && long[0].span === '60' && Math.abs(long[0].contentTop - long[0].header) <= 2 && long[0].visible,
    long,
  );
  await page.screenshot({ path: `${OUT}cell-span-${tag}-long.png` });
  // 長い結合の途中の行(100 行目)を押すと、結合の左上(70 行目)がアクティブ。
  await clickCellAt(page, 100, 'name');
  const categoryCol = await colIndex(page, 'category');
  await page.evaluate((col) => window.__grid.selectCell(100, col - 1), categoryCol);
  await focusGrid(page);
  await page.keyboard.press('ArrowRight');
  await waitIdle(page, 120);
  const inLong = await activeCell(page);
  check('キー: 長い結合の途中(100 行目)から右で入ると結合の左上(70 行目)がアクティブ', inLong?.row === 70 && inLong?.col === categoryCol, inLong);
  await page.keyboard.press('ArrowRight');
  await waitIdle(page, 120);
  const outLong = await activeCell(page);
  check('キー: もう一度右で入った行(100 行目)の右の列へ出る', outLong?.row === 100 && outLong?.col === categoryCol + 1, outLong);

  // 先頭へ戻して、押す・範囲・キー。
  await scrollTo(page, 0);
  await waitIdle(page, 200);
  await clickCellAt(page, 0, 'category', 2);
  const clicked = await activeCell(page);
  const sel = await selection(page);
  check('押す: 結合の 3 行目を押すと左上(0 行目)がアクティブ', clicked?.row === 0 && clicked?.col === categoryCol, clicked);
  check(
    '押す: 選択は結合の 4 行(0〜3 行目)',
    sel?.top === 0 && sel?.bottom === 3,
    sel,
  );
  await page.evaluate((col) => window.__grid.selectCell(2, col - 1), categoryCol);
  await focusGrid(page);
  await page.keyboard.press('Shift+ArrowRight');
  await waitIdle(page, 120);
  const grown = await selection(page);
  check(
    '範囲: 2 行目から右へ広げると結合をすべて含む(0〜3 行目)',
    grown?.top === 0 && grown?.bottom === 3,
    grown,
  );
  await page.evaluate((col) => window.__grid.selectCell(1, col), categoryCol);
  await focusGrid(page);
  await page.keyboard.press('ArrowDown');
  await waitIdle(page, 120);
  const down = await activeCell(page);
  check('キー: 結合の中から ↓ で結合の下の行(4 行目)', down?.row === 4 && down?.col === categoryCol, down);

  // 編集: 結合したすべての行へ 1 回で書き、元に戻すも 1 回。
  await page.evaluate(() => (window.__events.length = 0));
  await page.evaluate((col) => window.__grid.selectCell(0, col), categoryCol);
  await focusGrid(page);
  await page.keyboard.press('F2');
  await waitIdle(page, 120);
  const editor = await page.evaluate(() => {
    const el = document.querySelector('.ssg-cell-editor');
    const r = el?.getBoundingClientRect();
    return el ? { height: Math.round(r.height), top: Math.round(r.top) } : null;
  });
  check('編集: エディタは結合の一番上の 1 行の高さ', editor !== null && Math.abs(editor.height - h) <= 2 && Math.abs(editor.top - cat0.top) <= 2, { editor, h, top: cat0.top });
  await page.keyboard.press('Control+a');
  await page.keyboard.type('魚');
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  check('編集: 確定で結合の 4 行すべてに書く', JSON.stringify(await rowsOf(page, 0, 5, 'category')) === JSON.stringify(['魚', '魚', '魚', '魚', '野菜']), await rowsOf(page, 0, 5, 'category'));
  check('編集: onRowsChange は 1 回', (await rowsChanges(page)) === 1, await rowsChanges(page));
  await focusGrid(page);
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);
  check('元に戻す: 1 回で 4 行とも元に戻る', JSON.stringify(await rowsOf(page, 0, 4, 'category')) === JSON.stringify(['果物', '果物', '果物', '果物']), await rowsOf(page, 0, 4, 'category'));

  // 貼り付け・Delete。
  await page.evaluate((col) => window.__grid.selectCell(4, col), categoryCol);
  await focusGrid(page);
  await pasteText(page, '豆');
  await waitIdle(page, 200);
  check('貼り付け: 結合(4〜7 行目)のすべての行へ書く', JSON.stringify(await rowsOf(page, 4, 8, 'category')) === JSON.stringify(['豆', '豆', '豆', '豆']), await rowsOf(page, 4, 8, 'category'));
  await page.keyboard.press('Delete');
  await waitIdle(page, 200);
  const cleared = await rowsOf(page, 4, 8, 'category');
  const afterDelete = await readCell(page, 4, 'category');
  check('Delete: 結合のすべての行を空にし、空の値は結ばない', cleared.every((v) => v === '' || v === null) && afterDelete.count === 1 && afterDelete.rowSpan === null, { cleared, afterDelete });
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);

  // チェックボックス(有効は 3 行ずつ)。
  const activeCol = await colIndex(page, 'active');
  const before = await rowsOf(page, 0, 3, 'active');
  await page.evaluate((col) => window.__grid.selectCell(0, col), activeCol);
  await focusGrid(page);
  await page.keyboard.press(' ');
  await waitIdle(page, 200);
  const toggled = await rowsOf(page, 0, 3, 'active');
  check('チェックボックス: Space で結合の 3 行すべてを切り替える', toggled.every((v, i) => v === !before[i]), { before, toggled });

  // コピー: ふつうのコピーは行ごとに同じ値。
  await page.evaluate((col) => {
    window.__wdClipboard = undefined;
    window.__grid.selectRange({ start: { row: 0, col }, end: { row: 5, col } });
    window.__grid.focus();
  }, categoryCol);
  await page.keyboard.press('Control+c');
  await waitIdle(page, 200);
  const copied = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  // 0〜5 行目を選ぶと、範囲は 4〜7 行目の結合まで広がる(8 行)。
  check('コピー: 範囲は結合まで広がり、ふつうのコピーは行ごとに同じ値(果物 × 4・野菜 × 4)', copied === ['果物', '果物', '果物', '果物', '野菜', '野菜', '野菜', '野菜'].join('\n'), copied);

  // ホバー: 結合のセルには行のホバーの色を塗らない(隣のセルには塗る)。
  const nameBox = await page.locator('.ssg-body-row[data-row-index="1"] .ssg-body-cell[data-ssg-col-key="name"]').first().boundingBox();
  await page.mouse.move(nameBox.x + 10, nameBox.y + nameBox.height / 2);
  await waitIdle(page, 150);
  const hoverSpan = await readCell(page, 0, 'category');
  const hoverName = await readCell(page, 1, 'name');
  check('ホバー: 結合のセルは行の色を塗らない(同じ行の結合しないセルには塗る)', !hoverSpan.hovered && hoverName.hovered, { span: hoverSpan.hovered, name: hoverName.hovered });

  // エクスポートの cellSpans。
  const spans = await spansNow(page);
  check(
    'getExportData: cellSpans に結合の位置({ row: 0, col: カテゴリ, rowSpan: 4, colSpan: 1 } と備考の colSpan 2)',
    spans.some((s) => s.row === 0 && s.col === categoryCol - 0 && s.rowSpan === 4 && s.colSpan === 1) &&
      spans.some((s) => s.row === 9 && s.colSpan === 2 && s.rowSpan === 1),
    spans.slice(0, 6),
  );
  const csvLines = (await page.evaluate(() => window.__grid.exportCsv())).split('\n');
  check('CSV: 結合した行にも同じ値', csvLines.length === 201 && csvLines[2].includes('果物') && csvLines[4].includes('果物'), csvLines.slice(0, 3));

  // 検索: 結合のセルは 1 つと数える。
  await page.evaluate(() => window.__setProps({ find: true, onFindChange: (s) => (window.__find = s) }));
  await waitIdle(page, 150);
  await page.evaluate(() => window.__grid.openFind('長期'));
  await page.waitForFunction(() => window.__find && window.__find.matchCount >= 0 && window.__find.query === '長期', null, { timeout: 4000 }).catch(() => {});
  await waitIdle(page, 300);
  const found = await page.evaluate(() => window.__find?.matchCount);
  check('検索: 60 行の結合は 1 つと数える', found === 1, found);
  await page.evaluate(() => window.__grid.closeFind());

  // 並べ替え: 今の並びで結び直す(名前の降順 = カテゴリは 4 行ずつの逆順。長い結合はそのまま 60 行)。
  await page.evaluate(() => window.__grid.applyState({ sort: [{ key: 'name', direction: 'desc' }] }));
  await waitIdle(page, 300);
  const sorted = await spansNow(page);
  const longSorted = sorted.find((s) => s.col === categoryCol && s.rowSpan === 60);
  check('並べ替え: 名前の降順でも同じ値が隣り合う所を結び直す(長い結合は 70〜129 → 降順で 70〜129 行目)', longSorted?.row === 70, longSorted);
  await page.evaluate(() => window.__grid.applyState({ sort: [{ key: 'qty', direction: 'asc' }] }));
  await waitIdle(page, 300);
  const byQty = await page.evaluate((col) => {
    const data = window.__grid.getExportData({ includeCellSpans: true });
    // 期待: 今の並びで隣り合う同じカテゴリ(空は結ばない)
    const expected = [];
    let start = 0;
    for (let i = 1; i <= data.rows.length; i += 1) {
      const prev = data.rows[i - 1][col].value;
      const cur = i < data.rows.length ? data.rows[i][col].value : Symbol('end');
      if (cur !== prev) {
        if (i - start > 1 && prev !== '' && prev !== null) expected.push(`${start}:${i - start}`);
        start = i;
      }
    }
    const actual = data.cellSpans.filter((s) => s.col === col).map((s) => `${s.row}:${s.rowSpan}`);
    return { expected, actual };
  }, categoryCol);
  check('並べ替え: 数量の昇順の並びで、隣り合う同じカテゴリだけを結ぶ(期待と同じ)', JSON.stringify(byQty.expected) === JSON.stringify(byQty.actual), byQty);
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await waitIdle(page, 300);

  // 結合を外すと、ふつうのセル(印・属性なし)に戻る。
  await page.evaluate(() =>
    window.__setColumns(window.__columns().map((c) => ({ ...c, spanRows: undefined, colSpan: undefined }))),
  );
  await waitIdle(page, 300);
  const off = await page.evaluate(() => ({
    spanned: document.querySelectorAll('.ssg-body-cell--spanned, [aria-rowspan], [aria-colspan], .ssg-cell-span-content').length,
    cats: document.querySelectorAll('.ssg-body-row[data-pane="center"] .ssg-body-cell[data-ssg-col-key="category"]').length,
    rows: document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-index]').length,
  }));
  check('外す: 結合の印・属性・文字の箱が残らず、すべての行にカテゴリのセル', off.spanned === 0 && off.cats === off.rows && off.rows > 0, off);
  check('ページのエラーが無い', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await close();
}

// ── ページの境・行のドラッグ ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=60', viewport: { width: 1400, height: 800 } });
  await setupSpans(page, { n: 60, longRun: false });
  await page.evaluate(() => window.__setProps({ pagination: { pageSize: 10 }, enableRowSelection: false }));
  await waitIdle(page, 300);
  // カテゴリは 4 行ずつ: 8〜11 行目が 1 つの結合だが、ページの境(10 行目)で切れる。
  const tail = await readCell(page, 8, 'category');
  check('ページ送り: ページの境で切れる(8〜9 行目の 2 行)', tail.rowSpan === '2', tail);
  await page.evaluate(() => window.__grid.setPage(1));
  await waitIdle(page, 300);
  // 描いた行の data-row-index はページの中の番号(行番号の文字は通し番号)。
  const head = await readCell(page, 0, 'category');
  const headNumber = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-index="0"] .ssg-row-header-cell')?.textContent?.trim());
  check('ページ送り: 次のページは 10〜11 行目(行番号 11)の 2 行から', head.rowSpan === '2' && headNumber === '11', { head, headNumber });
  await page.evaluate(() => window.__setProps({ pagination: undefined, enableRowDrag: true }));
  await waitIdle(page, 300);

  // 行のドラッグ: 掴んでいる間は結合を外し、離すと今の並びで結び直す。
  const handle = page.locator('.ssg-body-row[data-row-index="5"] .ssg-row-drag-handle').first();
  const hb = await handle.boundingBox();
  const spannedBefore = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length);
  let during = -1;
  if (hb) {
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + 20, { steps: 3 });
    await page.mouse.move(hb.x + hb.width / 2, hb.y + 90, { steps: 6 });
    await waitIdle(page, 150);
    during = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length);
    await page.mouse.up();
    await waitIdle(page, 400);
  }
  const after = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length);
  check('行のドラッグ: 掴んでいる間は結合を外す', hb !== null && spannedBefore > 0 && during === 0, { spannedBefore, during });
  check('行のドラッグ: 離すと結び直す', after > 0, after);
  check('ページのエラーが無い(ページ送り・ドラッグ)', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await close();
}

// ── 別視点のレビューの修正(重なる結合を押す・行の選択の塗り・列のホバーの帯・高い結合を押してもスクロールしない・PageDown) ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=200', viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => window.__setProps({ enableRowSelection: true, hoverHighlight: 'cross' }));
  await setupSpans(page);
  await waitIdle(page, 300);
  const h = await rowHeight(page);
  const categoryCol = await colIndex(page, 'category');
  // 3 行目は有効の結合(3〜5 行目)を描く行で、カテゴリの結合(0〜3 行目)の下の端に重なる。
  const pointAt = async (rowIndex, key, offsetRows) => {
    const box = await page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`).first().boundingBox();
    return { x: box.x + Math.min(box.width / 2, 40), y: box.y + h * offsetRows + h / 2 };
  };
  const hitAt = (pt) =>
    page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y)?.closest('.ssg-body-cell');
      return el ? { key: el.getAttribute('data-ssg-col-key'), row: el.closest('.ssg-body-row')?.getAttribute('data-row-index') } : null;
    }, pt);
  const overlapPt = await pointAt(0, 'category', 3);
  const hit = await hitAt(overlapPt);
  check('重なる結合: 結合を描く行(3 行目)の上でも、上から伸びたカテゴリの結合(0 行目)が一番上', hit?.key === 'category' && hit?.row === '0', hit);
  await page.mouse.click(overlapPt.x, overlapPt.y);
  await waitIdle(page, 150);
  const clicked3 = await activeCell(page);
  check('重なる結合: そこを押すとカテゴリの結合の左上(0 行目)がアクティブ', clicked3?.row === 0 && clicked3?.col === categoryCol, clicked3);
  // 行の選択(3 行目 = 結合を描く行)。行の枠は塗らず、セルを塗る(カテゴリの結合を隠さない)。
  await page.evaluate(() => window.__grid.setRowSelection({ type: 'include', rowKeys: [window.__rows()[3].id] }));
  await waitIdle(page, 200);
  const checkedPaint = await page.evaluate(() => {
    const row = document.querySelector('.ssg-center-pane .ssg-body-row[data-row-index="3"]') ?? document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="3"]');
    const name = row?.querySelector('.ssg-body-cell[data-ssg-col-key="name"]');
    return {
      checked: row?.classList.contains('ssg-body-row--checked') ?? false,
      host: row?.classList.contains('ssg-body-row--span-host') ?? false,
      rowBg: row ? getComputedStyle(row).backgroundColor : null,
      nameBg: name ? getComputedStyle(name).backgroundColor : null,
    };
  });
  const hitChecked = await hitAt(overlapPt);
  check(
    '行の選択: 結合を描く行を選んでも行の枠は塗らず(透明)、セルを塗り、カテゴリの結合は隠れない',
    checkedPaint.checked && checkedPaint.host && /rgba\(0, 0, 0, 0\)|transparent/.test(checkedPaint.rowBg ?? '') &&
      !/rgba\(0, 0, 0, 0\)|transparent/.test(checkedPaint.nameBg ?? 'transparent') && hitChecked?.key === 'category' && hitChecked?.row === '0',
    { checkedPaint, hitChecked },
  );
  await page.screenshot({ path: `${OUT}cell-span-${tag}-overlap.png` });
  // 列のホバーの帯(hoverHighlight: 'cross')は結合のセルより上。
  await page.mouse.move(overlapPt.x, overlapPt.y - h * 2);
  await waitIdle(page, 150);
  const band = await page.evaluate(() => {
    const overlay = document.querySelector('.ssg-col-hover-overlay');
    const host = document.querySelector('.ssg-body-row--span-host');
    return {
      overlay: overlay ? Number(getComputedStyle(overlay).zIndex) : null,
      host: host ? Number(getComputedStyle(host).zIndex) : null,
      display: overlay ? getComputedStyle(overlay).display : null,
    };
  });
  check('列のホバーの帯: 結合を描く行(z-index 1)より上に重ねる', band.overlay !== null && band.host !== null && band.overlay > band.host, band);
  await page.evaluate(() => window.__setProps({ hoverHighlight: undefined }));
  await page.evaluate(() => window.__grid.setRowSelection({ type: 'include', rowKeys: [] }));

  // 1 画面より高い結合(70〜129 行目)の途中を押しても、左上へスクロールしない。
  await scrollTo(page, h * 100);
  await waitIdle(page, 300);
  const before = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop);
  const longCell = await page.evaluate(() => {
    const cell = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="category"]')].find((c) => (c.textContent ?? '').includes('長期'));
    const r = cell?.getBoundingClientRect();
    const header = document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().bottom ?? 0;
    return r ? { x: r.left + 30, y: Math.max(r.top, header) + 200 } : null;
  });
  if (longCell) await page.mouse.click(longCell.x, longCell.y);
  await waitIdle(page, 300);
  const after = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop);
  const tall = await activeCell(page);
  check(
    '高い結合: 途中を押すと左上(70 行目)がアクティブで、スクロールは動かない',
    longCell !== null && tall?.row === 70 && tall?.col === categoryCol && Math.abs(after - before) <= 1,
    { tall, before, after },
  );
  // PageDown: 結合の下の端から 1 画面ぶん(結合の中に戻らない)。
  await focusGrid(page);
  await page.keyboard.press('PageDown');
  await waitIdle(page, 300);
  const paged = await activeCell(page);
  check('PageDown: 1 画面より高い結合からは結合の下(130 行目より後)へ', paged !== null && paged.row >= 130 && paged.col === categoryCol, paged);
  await page.keyboard.press('PageUp');
  await waitIdle(page, 300);
  const pagedUp = await activeCell(page);
  check('PageUp: 戻ると結合の左上(70 行目)より上には飛ばない(結合に入る)', pagedUp !== null && pagedUp.row <= 129 && pagedUp.col === categoryCol, pagedUp);
  check('ページのエラーが無い(レビューの修正)', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await close();
}

// ── 実アプリの点検の修正(1 つの結合のコピーと貼り付け・Shift+クリックの選び直し・キーで入った高い結合のスクロール) ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=200', viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => window.__setProps({ enableRowSelection: false }));
  await setupSpans(page);
  await waitIdle(page, 300);
  const categoryCol = await colIndex(page, 'category');
  const nameCol = await colIndex(page, 'name');

  // CS3-01: 1 つの結合(果物 0〜3 行目)をコピーして、野菜の結合(4〜7 行目)へ貼ると、その結合だけを埋める(肉 8〜11 行目へはみ出さない)。
  await page.evaluate((col) => {
    window.__wdClipboard = undefined;
    window.__grid.selectCell(0, col);
    window.__grid.focus();
  }, categoryCol);
  await page.keyboard.press('Control+c');
  await waitIdle(page, 200);
  const one = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  check('1 つの結合のコピー: ほかのアプリへは行ごとの値(果物 × 4)', one === ['果物', '果物', '果物', '果物'].join('\n'), one);
  const changesBefore = await rowsChanges(page);
  await page.evaluate((col) => {
    window.__grid.selectCell(4, col);
    window.__grid.focus();
  }, categoryCol);
  await pasteText(page, one ?? '');
  await waitIdle(page, 200);
  const pasted = await rowsOf(page, 4, 12, 'category');
  check(
    '1 つの結合の貼り付け: 野菜の結合(4〜7 行目)だけを果物にし、肉の結合(8〜11 行目)は変えない(onRowsChange 1 回)',
    JSON.stringify(pasted) === JSON.stringify(['果物', '果物', '果物', '果物', '肉', '肉', '肉', '肉']) && (await rowsChanges(page)) === changesBefore + 1,
    pasted,
  );
  const grown = await readCell(page, 0, 'category');
  check('1 つの結合の貼り付け: 果物の結合は 0〜7 行目の 8 行になる', grown.count === 1 && grown.rowSpan === '8', grown);
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);

  // CS2-01: Shift+クリックで結合まで広げた後、もう一度 Shift+クリックすると、広げる前の起点(押したセル)から選び直す。
  const boxOf = async (rowIndex, key) => {
    const box = await page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`).first().boundingBox();
    return { x: box.x + Math.min(box.width / 2, 30), y: box.y + 8 };
  };
  const start = await boxOf(2, 'name');
  await page.mouse.click(start.x, start.y);
  await waitIdle(page, 150);
  const toMerge = await boxOf(0, 'category');
  await page.keyboard.down('Shift');
  await page.mouse.click(toMerge.x, toMerge.y);
  await page.keyboard.up('Shift');
  await waitIdle(page, 150);
  const widened = await page.evaluate(() => window.__grid.getSelection());
  const back = await boxOf(5, 'name');
  await page.keyboard.down('Shift');
  await page.mouse.click(back.x, back.y);
  await page.keyboard.up('Shift');
  await waitIdle(page, 150);
  const reselected = await page.evaluate(() => window.__grid.getSelection());
  const activeAfter = await activeCell(page);
  check(
    'Shift+クリックの選び直し: 結合(0〜3 行目)まで広げた後も、起点は押したセル(2 行目)のまま・アクティブセルも範囲の中',
    widened?.type === 'cell' &&
      Math.max(widened.range.start.row, widened.range.end.row) === 3 &&
      reselected?.type === 'cell' &&
      reselected.range.start.row === 2 &&
      reselected.range.start.col === nameCol &&
      reselected.range.end.row === 5 &&
      activeAfter?.row === 2 &&
      activeAfter?.col === nameCol,
    { widened, reselected, activeAfter },
  );

  // CS5-01: キーで高い結合(70〜129 行目)に入ったとき、左上の行が見えていなければ左上へスクロールする(押したときは動かさない)。
  await page.evaluate((col) => window.__grid.scrollToCell(110, col, { align: 'center' }), nameCol);
  await waitIdle(page, 300);
  const nameAt = await boxOf(110, 'name');
  await page.mouse.click(nameAt.x, nameAt.y);
  await waitIdle(page, 200);
  const keyFrom = await activeCell(page);
  await page.keyboard.press(nameCol > categoryCol ? 'ArrowLeft' : 'ArrowRight');
  for (let i = 1; i < Math.abs(nameCol - categoryCol); i += 1) {
    await page.keyboard.press(nameCol > categoryCol ? 'ArrowLeft' : 'ArrowRight');
  }
  await waitIdle(page, 400);
  const entered = await activeCell(page);
  const topVisible = await page.evaluate(() => {
    const header = document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().bottom ?? 0;
    const cell = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="category"]')].find((c) => (c.textContent ?? '').includes('長期'));
    const rect = cell?.getBoundingClientRect();
    return rect ? { top: Math.round(rect.top), header: Math.round(header) } : null;
  });
  check(
    'キーで高い結合に入る: 左上(70 行目)がアクティブで、結合の上の端が見える所までスクロールする',
    keyFrom?.row === 110 && entered?.row === 70 && entered?.col === categoryCol && topVisible !== null && topVisible.top >= topVisible.header - 2,
    { keyFrom, entered, topVisible },
  );
  check('ページのエラーが無い(実アプリの点検の修正)', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await close();
}

// ── 縮めた縦のスクロール(60 万行 = Chromium 15M px・Firefox 8M px を超える)と固定したラベル行の下の文字 ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=200', viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => window.__setProps({ enableRowSelection: false }));
  await page.evaluate(() => {
    const rows = window.__makeRows(600000, 1).map((row, i) => ({ ...row, category: i >= 200000 && i < 400000 ? '長期' : ['果物', '野菜', '肉'][Math.floor(i / 4) % 3] }));
    window.__setRows(rows);
    window.__setColumns(window.__columns().map((column) => (column.key === 'category' ? { ...column, spanRows: true, editor: undefined } : column)));
  });
  await waitIdle(page, 800);
  await page.evaluate(() => window.__grid.scrollToRow(300000, { align: 'start' }));
  await waitIdle(page, 600);
  const scaled = await page.evaluate(() => {
    const sc = document.querySelector('.ssg-scroll-container');
    const header = document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().bottom ?? 0;
    const cells = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="category"]')].filter((c) => (c.textContent ?? '').includes('長期'));
    return {
      scrollHeight: sc.scrollHeight,
      count: cells.length,
      span: cells[0]?.getAttribute('aria-rowspan'),
      contentTop: Math.round(cells[0]?.querySelector('.ssg-cell-span-content')?.getBoundingClientRect().top ?? -1),
      header: Math.round(header),
    };
  });
  check(
    '縮めたスクロール: 20 万行の結合の途中でも、文字は列見出しのすぐ下(1 つ・aria-rowspan 200000)',
    scaled.count === 1 && scaled.span === '200000' && Math.abs(scaled.contentTop - scaled.header) <= 2,
    scaled,
  );
  await page.screenshot({ path: `${OUT}cell-span-${tag}-scaled.png` });

  // 固定したラベル行の帯の下。
  await page.evaluate(() => {
    const data = window.__makeRows(200, 1).map((row, i) => ({ ...row, category: i < 150 ? '長期' : '短期' }));
    window.__setRows([{ id: -1, isLabel: true, label: '第 1 部' }, ...data]);
    window.__setProps({ labelRow: { isLabelRow: (r) => r.isLabel === true, getLabel: (r) => r.label ?? '', sticky: true } });
  });
  await waitIdle(page, 400);
  await page.evaluate(() => window.__grid.scrollToRow(60, { align: 'start' }));
  await waitIdle(page, 400);
  const labeled = await page.evaluate(() => {
    const header = document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().bottom ?? 0;
    const bands = [...document.querySelectorAll('[data-ssg-sticky-label]')].map((b) => b.getBoundingClientRect()).filter((r) => r.height > 0 && r.bottom > header);
    const bandBottom = bands.length > 0 ? Math.min(...bands.map((r) => r.bottom)) : null;
    const cell = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="category"]')].find((c) => (c.textContent ?? '').includes('長期'));
    return {
      header: Math.round(header),
      bandBottom: bandBottom === null ? null : Math.round(bandBottom),
      contentTop: Math.round(cell?.querySelector('.ssg-cell-span-content')?.getBoundingClientRect().top ?? -1),
    };
  });
  check(
    '固定したラベル行: 結合の文字はラベル行の帯の下に留まる(帯に隠れない)',
    labeled.bandBottom !== null && labeled.bandBottom > labeled.header && Math.abs(labeled.contentTop - labeled.bandBottom) <= 2,
    labeled,
  );
  await page.screenshot({ path: `${OUT}cell-span-${tag}-label.png` });
  check('ページのエラーが無い(縮めたスクロール・ラベル行)', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await close();
}

summary();