// 追加(1.13.0 / 範囲の飾り rangeDecorations と差分の表示 trackChanges の baseline): 実ブラウザでの確かめ(`?s=basic`。列の定義は
//   ハーネスの既定 = ID は左に固定・右寄せ、状態は右に固定、非表示の列あり)。
//   範囲の飾り:
//   - 枠の位置と大きさが範囲のセルを合わせた四角と同じ(左 / 中央 / 右のペインに分けて描く・離れた行は枠を分ける)。
//   - 名札は上の線にまたがり、上の行の文字を隠さない側(左端の列が数値なら左、両端が文字なら右。角から 10px 内側)。一番上の行では
//     枠の内側。文字の色は地の色の上で読める白か濃い色。範囲の上がスクロールで隠れたら見えている行の内側へ下ろす。
//   - 色・塗り・破線、ポインタを受けない(枠の上からセルを押せる)、アクティブセルの説明に名札。
//   - 並べ替え・絞り込み・縦横のスクロールの後も、描いているセルと枠がずれない(Solid 版の行の使い回しを含む)。
//   - 範囲を変えても同じ要素が動く・motion="off" で滑らせない・1,000 を超えたら 1 回警告・200 個の速さ・ハイコントラスト。
//   差分の表示:
//   - 変更のセル / 追加の行 / 削除の行(showRemoved)の印と色、行番号、下部バーの件数、getChanges()。
//   - ▲ ▼ と goToNextChange で順に回る(削除の行の目印・遠くの変更へスクロール・端から反対の端へ・aria-live の読み上げ)。
//   - ↓ は削除の行を読み飛ばす・削除の行は押してもアクティブセルにならない・コピーに入らない。
//   - 打ち直しで消える・元に戻す・revertChanges と元に戻す・changedOnly / showOriginal・並べ替えと絞り込みの中の削除の行。
//   - 描いた印が getChanges() とずれない(縦横のスクロールの後も)・2 万行の比べ方の速さ・保存済みにするの警告・英語・外す。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/range-diff-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, clearEvents, events, scrollTo, SUPPORTS, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const EXPECTED_WARNINGS = ['rangeDecorations', 'does nothing while trackChanges.baseline'];

// ───────────────────────── 範囲の飾り ─────────────────────────

// 飾りの枠と名札(画面の座標)。
const framesOf = (page, id) =>
  page.evaluate((target) => {
    return [...document.querySelectorAll(`.ssg-range-decoration[data-ssg-range-decoration="${target}"]`)].map((element) => {
      const rect = element.getBoundingClientRect();
      const label = element.querySelector('.ssg-range-decoration-label');
      const labelRect = label?.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        classes: element.className,
        borderColor: style.borderTopColor,
        borderStyle: style.borderTopStyle,
        background: style.backgroundColor,
        pointerEvents: style.pointerEvents,
        ariaHidden: element.getAttribute('aria-hidden'),
        label: label
          ? {
              text: label.textContent,
              classes: label.className,
              left: labelRect.left,
              top: labelRect.top,
              right: labelRect.right,
              bottom: labelRect.bottom,
              width: labelRect.width,
              background: getComputedStyle(label).backgroundColor,
              color: getComputedStyle(label).color,
              overflow: label.scrollWidth > label.clientWidth,
            }
          : null,
      };
    });
  }, id);

// 行のキーと列のキーのセルを合わせた四角(画面の座標)。
const unionOf = (page, rowKeys, columnKeys) =>
  page.evaluate(
    ({ rowKeys, columnKeys }) => {
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (const rowKey of rowKeys) {
        for (const key of columnKeys) {
          const element = document.querySelector(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${key}"]`);
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          left = Math.min(left, rect.left);
          top = Math.min(top, rect.top);
          right = Math.max(right, rect.right);
          bottom = Math.max(bottom, rect.bottom);
        }
      }
      return { left, top, right, bottom };
    },
    { rowKeys, columnKeys },
  );
const near = (a, b, tolerance = 1.5) =>
  a !== null && b !== null && ['left', 'top', 'right', 'bottom'].every((side) => Math.abs(a[side] - b[side]) <= tolerance);

// 描いているすべてのセル(見えているもの)について、飾りの範囲の中なら同じペインのその飾りの枠の中、外なら枠の外。
//   隠れたセル(固定列の下・列見出しの下)は elementFromPoint で外す。
const coverage = (page, specs) =>
  page.evaluate((specs) => {
    const problems = [];
    let covered = 0;
    for (const spec of specs) {
      const frames = [...document.querySelectorAll(`.ssg-range-decoration[data-ssg-range-decoration="${spec.id}"]`)];
      const rowSet = new Set(spec.rowKeys.map(String));
      const colSet = new Set(spec.columnKeys);
      for (const element of document.querySelectorAll('.ssg-body-row[data-row-key] .ssg-body-cell[data-ssg-col-key]')) {
        const row = element.closest('.ssg-body-row');
        if (row.classList.contains('ssg-body-row--removed')) continue;
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const top = document.elementFromPoint(x, y);
        if (!top || top.closest('.ssg-body-cell') !== element) continue;
        const want = rowSet.has(row.getAttribute('data-row-key')) && colSet.has(element.getAttribute('data-ssg-col-key'));
        const has = frames.some((frame) => {
          if (!frame.parentElement?.contains(element)) return false;
          const box = frame.getBoundingClientRect();
          return x > box.left && x < box.right && y > box.top && y < box.bottom;
        });
        if (want) covered += 1;
        if (want !== has) problems.push(`${spec.id} ${row.getAttribute('data-row-key')}/${element.getAttribute('data-ssg-col-key')} want=${want} has=${has}`);
      }
    }
    return { problems: problems.slice(0, 8), problemCount: problems.length, covered };
  }, specs);
const coveredRight = async (page, specs, name, minCovered = 1) => {
  const state = await coverage(page, specs);
  check(`${name}: 枠が範囲のセルと同じ`, state.problemCount === 0 && state.covered >= minCovered, state.problemCount ? state.problems : { covered: state.covered });
  return state;
};
const setDecorations = async (page, decorations) => {
  await page.evaluate((value) => window.__setProps({ rangeDecorations: value }), decorations);
  await waitIdle(page, 250);
};
const DECORATIONS = [
  { id: 'review', rowKeys: [3, 4, 5], columnKeys: ['qty', 'price'], label: '確認中', color: '#d97706', fill: true },
  { id: 'span', rowKeys: [8], columnKeys: ['id', 'name', 'qty', 'status'], label: 'またぐ', lineStyle: 'dashed' },
  { id: 'top', rowKeys: [1], columnKeys: ['note'], label: '上の行' },
  { id: 'apart', rowKeys: [10, 12], columnKeys: ['name'] },
  { id: 'hidden', rowKeys: [2], columnKeys: ['secret'] },
  { id: 'long', rowKeys: [15], columnKeys: ['note'], label: 'とても長い名札の文字がここに入ります。とても長い名札の文字がここに入ります。とても長い名札の文字' },
];
const COVERAGE_SPECS = DECORATIONS.filter((d) => d.id !== 'hidden');

{
  const { page, close, pageErrors } = await open('basic', { query: 'n=300', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await setDecorations(page, DECORATIONS);

  // ── 枠の位置と名札 ──
  {
    const review = await framesOf(page, 'review');
    const union = await unionOf(page, [3, 4, 5], ['qty', 'price']);
    check('review: 1 つの枠が 3 行 × 2 列のセルと同じ四角', review.length === 1 && near(review[0], union), { review: review[0], union });
    check('review: 色・塗り・aria-hidden・ポインタを受けない', review[0]?.borderColor === 'rgb(217, 119, 6)' && review[0]?.background !== 'rgba(0, 0, 0, 0)' && review[0]?.ariaHidden === 'true' && review[0]?.pointerEvents === 'none', review[0]);
    const label = review[0]?.label;
    // 変更(1.13.0 の点検 RD1-03 / RD1-05): 名札は枠の角から 10px 内側、文字の色は地の色で読める白か濃い色(琥珀色は濃い色)。
    check('review: 名札は上の線にまたがり左(左端の列が数値。角から 10px 内側)', !!label && label.text === '確認中' && label.top < review[0].top && label.bottom > review[0].top && Math.abs(label.left - review[0].left - 10) <= 3 && !label.classes.includes('--right'), label);
    check('review: 名札の地は枠の色・文字は地の上で読める濃い色', label?.background === 'rgb(217, 119, 6)' && label?.color === 'rgb(11, 18, 32)', label);

    const span = await framesOf(page, 'span');
    const spanLeft = await unionOf(page, [8], ['id']);
    const spanCenter = await unionOf(page, [8], ['name', 'qty']);
    const spanRight = await unionOf(page, [8], ['status']);
    const sorted = [...span].sort((a, b) => a.left - b.left);
    check(
      'span: 固定列をまたぐ範囲は左 / 中央 / 右の 3 つの枠(中央は隣り合う 2 列で 1 つ)',
      span.length === 3 && near(sorted[0], spanLeft) && near(sorted[1], spanCenter) && near(sorted[2], spanRight),
      { span: sorted.map((f) => [f.left, f.right]), spanLeft, spanCenter, spanRight },
    );
    // ID(左の固定列の端)→ 名前(中央の先頭)は続いているので境目に線を引かない。数量と状態の間には列があるので閉じる。
    check(
      'span: 続いている境目にだけ線を引かない(左は右なし・中央は左なし右あり・右は左あり)',
      sorted[0]?.classes.includes('--open-right') && sorted[1]?.classes.includes('--open-left') && !sorted[1]?.classes.includes('--open-right') && !sorted[2]?.classes.includes('--open-left'),
      sorted.map((f) => f.classes),
    );
    check('span: 破線・名札は最初(左)の枠だけ', span.every((f) => f.borderStyle === 'dashed') && sorted[0]?.label?.text === 'またぐ' && sorted.slice(1).every((f) => f.label === null), sorted.map((f) => [f.borderStyle, f.label?.text ?? null]));

    const top = await framesOf(page, 'top');
    check('top: 一番上の行の名札は枠の内側・両端が文字なら右(角から 10px 内側)・濃い地の文字は白', top.length === 1 && top[0].label?.classes.includes('--inside') && top[0].label?.classes.includes('--right') && top[0].label.top >= top[0].top && Math.abs(top[0].right - top[0].label.right - 10) <= 3 && top[0].label.color === 'rgb(255, 255, 255)', top[0]);
    const apart = await framesOf(page, 'apart');
    check('apart: 離れた行は枠を分ける・名札なし', apart.length === 2 && apart.every((f) => f.label === null), apart.length);
    check('hidden: 隠した列には描かない', (await framesOf(page, 'hidden')).length === 0);
    const long = await framesOf(page, 'long');
    check('long: 長い名札は 220px で切る(…)', long[0]?.label?.width <= 220.5 && long[0]?.label?.overflow === true, long[0]?.label);
    await coveredRight(page, COVERAGE_SPECS, 'はじめ', 10);
    await page.screenshot({ path: `${OUT}range-diff-${FRAMEWORK}-${BROWSER}-decorations.png` });

    // 追加(1.13.0 の点検 RD1-01 / RD2-05): 範囲の上がスクロールで隠れたら、名札は見えている一番上の行の内側へ下ろす
    //   (列見出しの裏に隠れない・名札が消えない)。
    const geometry = await page.evaluate(() => {
      const first = document.querySelector('.ssg-body-row[data-row-key="1"]').getBoundingClientRect();
      const third = document.querySelector('.ssg-body-row[data-row-key="3"]').getBoundingClientRect();
      return { headerBottom: first.top, offset: third.top - first.top, height: third.height };
    });
    await scrollTo(page, Math.round(geometry.offset + geometry.height * 1.5), 0);
    await waitIdle(page, 300);
    const scrolledLabel = (await framesOf(page, 'review')).find((frame) => frame.label !== null)?.label ?? null;
    check(
      '範囲の上がスクロールで隠れたら、名札は見えている行の内側(列見出しに隠れない)',
      !!scrolledLabel && scrolledLabel.classes.includes('--inside') && scrolledLabel.top >= geometry.headerBottom - 1,
      { label: scrolledLabel, headerBottom: geometry.headerBottom },
    );
    await scrollTo(page, 0, 0);
    await waitIdle(page, 300);
  }

  // ── ポインタを受けない・アクティブセルの説明 ──
  {
    const point = await cell(page, 3, 'price').evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.ssg-body-cell')?.getAttribute('data-ssg-col-key') ?? null, point);
    check('枠の上の elementFromPoint はセル', hit === 'price', hit);
    await page.mouse.click(point.x, point.y);
    await waitIdle(page, 200);
    const active = await page.evaluate(() => window.__grid.getActiveCell());
    const priceCol = await page.evaluate(() => window.__grid.getColIndex('price'));
    check('枠の上からセルを押せる', active?.row === 3 && active?.col === priceCol, { active, priceCol });
    const description = await cell(page, 3, 'price').getAttribute('aria-description');
    check('範囲の中のアクティブセルの説明に名札', (description ?? '').includes('確認中'), description);
    await cell(page, 3, 'name').click();
    await waitIdle(page, 150);
    const outside = await cell(page, 3, 'name').getAttribute('aria-description');
    check('範囲の外のセルの説明には入らない', !(outside ?? '').includes('確認中'), outside);
  }

  // ── 範囲を変えても同じ要素が動く・滑る・motion="off" ──
  {
    await page.evaluate(() => {
      const frame = document.querySelector('.ssg-range-decoration[data-ssg-range-decoration="review"]');
      frame.__ssgMark = 'same';
    });
    const before = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-range-decoration[data-ssg-range-decoration="review"]')).transitionDuration);
    await setDecorations(page, [{ ...DECORATIONS[0], rowKeys: [6, 7] }, ...DECORATIONS.slice(1)]);
    const after = await page.evaluate(() => document.querySelector('.ssg-range-decoration[data-ssg-range-decoration="review"]')?.__ssgMark ?? null);
    check('範囲を変えても同じ要素(滑って動く)', after === 'same', after);
    check('既定の動きでは transition がある', before.split(',').some((value) => parseFloat(value) > 0), before);
    const union = await unionOf(page, [6, 7], ['qty', 'price']);
    check('動いた先の枠が新しい範囲のセルと同じ', near((await framesOf(page, 'review'))[0], union), union);
    await page.evaluate(() => window.__setProps({ motion: 'off' }));
    await waitIdle(page, 200);
    const off = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-range-decoration[data-ssg-range-decoration="review"]')).transitionDuration);
    check('motion="off" では滑らせない', off.split(',').every((value) => parseFloat(value) === 0), off);
    await page.evaluate(() => window.__setProps({ motion: undefined }));
    await setDecorations(page, DECORATIONS);
  }

  // ── 並べ替え・絞り込み・スクロールの後も枠とセルがずれない ──
  {
    await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'id', direction: 'desc' }] }));
    await waitIdle(page, 300);
    await scrollTo(page, 1e6);
    await waitIdle(page, 300);
    await coveredRight(page, COVERAGE_SPECS, 'ID の降順で末尾へ', 3);
    await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'price', direction: 'asc' }] }));
    await waitIdle(page, 300);
    for (const [top, left, name] of [
      [0, 0, '単価の昇順・先頭'],
      [2400, 0, '単価の昇順・縦に 2400px'],
      [4800, 400, '単価の昇順・縦 4800px・横 400px'],
      [0, 260, '単価の昇順・先頭・横 260px'],
    ]) {
      await scrollTo(page, top, left);
      await waitIdle(page, 250);
      await coveredRight(page, COVERAGE_SPECS, name, 0);
    }
    // 単価の昇順で離れた review の行は、見えている所でそれぞれ枠になる(3 行がすべて見えるとは限らないので数は見ない)。
    await page.evaluate(() => window.__grid.applyState({ sort: [], filters: { globalText: 'item-00000' } }));
    await waitIdle(page, 400);
    await scrollTo(page, 0, 0);
    await waitIdle(page, 250);
    await coveredRight(page, COVERAGE_SPECS, '「item-00000」で絞り込み(1〜9 行)', 5);
    check('絞り込みで消えた行(10・12)の枠は無い', (await framesOf(page, 'apart')).length === 0);
    await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }));
    await waitIdle(page, 400);
    // 列を隠すとその列の枠も消え、中央の枠が詰まる。
    await page.evaluate(() => window.__setColumns(window.__columns().map((c) => (c.key === 'qty' ? { ...c, visible: false } : c))));
    await waitIdle(page, 300);
    const reviewHidden = await framesOf(page, 'review');
    check('数量を隠すと review は単価の列だけ', reviewHidden.length === 1 && near(reviewHidden[0], await unionOf(page, [3, 4, 5], ['price'])), reviewHidden.length);
    await page.evaluate(() => window.__setColumns(window.__columns().map((c) => (c.key === 'qty' ? { ...c, visible: true } : c))));
    await waitIdle(page, 300);
    await coveredRight(page, COVERAGE_SPECS, '数量を戻した', 10);
  }

  // ── 数と速さ ──
  {
    await clearEvents(page);
    const many = Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, rowKeys: [i + 1], columnKeys: i % 2 === 0 ? ['qty', 'price'] : ['note'], label: i % 10 === 0 ? `名札 ${i}` : undefined }));
    const elapsed = await page.evaluate(async (value) => {
      const start = performance.now();
      window.__setProps({ rangeDecorations: value });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return performance.now() - start;
    }, many);
    const drawn = await page.evaluate(() => document.querySelectorAll('.ssg-range-decoration').length);
    check('200 個の飾りを描く(見えている行の分)', drawn > 10 && drawn <= 200, { drawn, elapsedMs: Math.round(elapsed) });
    check('200 個の飾りを渡してから 2 フレーム以内に描く(開発ビルドで 500ms 未満)', elapsed < 500, Math.round(elapsed));
    const scrollTime = await page.evaluate(async () => {
      const scroller = document.querySelector('.ssg-scroll-container');
      const start = performance.now();
      for (let i = 1; i <= 10; i += 1) {
        scroller.scrollTop = i * 300;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return (performance.now() - start) / 10;
    });
    check('200 個の飾りがあっても縦のスクロールの 1 フレームは 100ms 未満', scrollTime < 100, Math.round(scrollTime));
    await scrollTo(page, 0, 0);
    await waitIdle(page, 200);
    const warnings = () => page.evaluate(() => window.__errors.filter((line) => line.startsWith('[warn]') && line.includes('rangeDecorations')).length);
    const before = await warnings();
    const tooMany = Array.from({ length: 1001 }, (_, i) => ({ id: `w${i}`, rowKeys: [(i % 300) + 1], columnKeys: ['name'] }));
    await setDecorations(page, tooMany);
    await setDecorations(page, [...tooMany, { id: 'w-extra', rowKeys: [1], columnKeys: ['qty'] }]);
    check('1,000 を超えたら開発時に 1 回だけ警告', (await warnings()) - before === 1, (await warnings()) - before);
    await setDecorations(page, DECORATIONS);
  }

  // ── ハイコントラスト ──
  if (SUPPORTS.emulateMedia && BROWSER === 'chromium') {
    await page.emulateMedia({ forcedColors: 'active' });
    await waitIdle(page, 200);
    const forced = await framesOf(page, 'review');
    const highlight = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.color = 'Highlight';
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    check('ハイコントラストでは枠をシステムの強調の色で', forced[0]?.borderColor === highlight, { border: forced[0]?.borderColor, highlight });
    await page.emulateMedia({ forcedColors: 'none' });
  } else {
    skip('ハイコントラストでは枠をシステムの強調の色で', 'forced-colors の切り替えは Chromium だけ');
  }

  const errors = unexpectedPageErrors(pageErrors, EXPECTED_WARNINGS);
  check('範囲の飾り: 想定外のページのエラー・警告なし', errors.length === 0, errors.slice(0, 5));
  await close();
}

// ───────────────────────── 差分の表示 ─────────────────────────

// 描いている行とセルの印が getChanges() と同じか(追加・削除・変更のセル)。
const diffConsistency = (page) =>
  page.evaluate(() => {
    const changes = window.__grid.getChanges();
    const cells = new Map(changes.rows.map((entry) => [String(entry.rowKey), new Set(entry.columnKeys)]));
    const added = new Set((changes.added ?? []).map((entry) => String(entry.rowKey)));
    const removed = new Set((changes.removed ?? []).map((entry) => String(entry.rowKey)));
    const problems = [];
    let rowsSeen = 0;
    for (const row of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
      const key = row.getAttribute('data-row-key');
      rowsSeen += 1;
      const isRemoved = row.classList.contains('ssg-body-row--removed');
      if (isRemoved !== removed.has(key)) problems.push(`removed ${key} want=${removed.has(key)} has=${isRemoved}`);
      const isAdded = row.classList.contains('ssg-body-row--added');
      if (isAdded !== added.has(key)) problems.push(`added ${key} want=${added.has(key)} has=${isAdded}`);
      for (const element of row.querySelectorAll('.ssg-body-cell[data-ssg-col-key]')) {
        const colKey = element.getAttribute('data-ssg-col-key');
        const want = !isRemoved && (cells.get(key)?.has(colKey) ?? false);
        const has = element.classList.contains('ssg-body-cell--unsaved');
        if (want !== has) problems.push(`cell ${key}/${colKey} want=${want} has=${has}`);
      }
      const header = row.querySelector('.ssg-row-header-cell');
      if (header) {
        const text = header.textContent ?? '';
        if (isRemoved && !text.includes('−')) problems.push(`header ${key} no minus`);
        if (!isRemoved && text.includes('−')) problems.push(`header ${key} stray minus`);
      }
    }
    const chip = document.querySelector('.ssg-bar-chip--diff')?.textContent ?? null;
    return { problems: problems.slice(0, 8), problemCount: problems.length, rowsSeen, chip, changes: { rowCount: changes.rowCount, cellCount: changes.cellCount, addedCount: changes.addedCount, removedCount: changes.removedCount } };
  });
const diffConsistent = async (page, name) => {
  const state = await diffConsistency(page);
  check(`${name}: 描いた印が getChanges() と同じ`, state.problemCount === 0 && state.rowsSeen > 0, state.problemCount ? state.problems : { rows: state.rowsSeen, chip: state.chip });
  return state;
};
const chipText = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent ?? null);
const rowTop = (page, key) => page.evaluate((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] .ssg-body-cell`)?.getBoundingClientRect().top ?? null, key);
const rowBottom = (page, key) => page.evaluate((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] .ssg-body-cell`)?.getBoundingClientRect().bottom ?? null, key);
const navState = (page) =>
  page.evaluate(() => {
    const active = window.__grid.getActiveCell();
    const target = document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key') ?? null;
    const row = active ? document.querySelector(`.ssg-body-row[data-row-index="${active.row}"]`)?.getAttribute('data-row-key') ?? null : null;
    const colKey = active ? window.__columns().find((c) => c.visible !== false && window.__grid.getColIndex(c.key) === active.col)?.key ?? null : null;
    return target !== null ? `row:${target}` : row !== null ? `${row}/${colKey}` : null;
  });
// 前の版(baseline)と今の行: 2 の名前・5 の単価と備考・180 の単価を変更、4 と 7 を削除、9001 を 11 の後に追加。
const applyDiff = (page, n, options = {}) =>
  page.evaluate(
    ({ n, options }) => {
      const base = window.__rows().slice();
      window.__baseline = base;
      const next = base
        .filter((row) => row.id !== 4 && row.id !== 7)
        .map((row) => (row.id === 2 ? { ...row, name: 'changed-2' } : row.id === 5 ? { ...row, price: 1, note: 'x' } : row.id === Math.min(180, n) ? { ...row, price: 999999 } : row));
      next.splice(9, 0, { ...base[0], id: 9001, name: 'added-9001' });
      window.__setRows(next);
      window.__setProps({
        trackChanges: { baseline: base, showRemoved: true, ...options },
        onChangesChange: (summary) => window.__events.push({ type: 'onChangesChange', payload: summary, t: performance.now() }),
      });
    },
    { n, options },
  );
const setTrack = (page, options) =>
  page.evaluate((value) => window.__setProps({ trackChanges: { baseline: window.__baseline, showRemoved: true, ...value } }), options);
const typeInto = async (page, rowIndex, key, text) => {
  await cell(page, rowIndex, key).click();
  await waitIdle(page, 60);
  await page.keyboard.type(text);
  await waitIdle(page, 60);
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
};
const viewIndexOf = (page, key) => page.evaluate((k) => window.__grid.getViewRowIndex(k), key);

{
  const { page, close, pageErrors } = await open('basic', { query: 'n=300', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await applyDiff(page, 300);
  await waitIdle(page, 500);

  // ── 印と件数 ──
  {
    const rootDiff = await page.evaluate(() => document.querySelector('.ssg-root')?.classList.contains('ssg-root--diff'));
    check('ルートに .ssg-root--diff', rootDiff === true);
    const state = await diffConsistent(page, 'はじめ');
    check('下部バーの件数', state.chip === '追加 1 行・削除 2 行・変更 4 セル(3 行)', state.chip);
    check('getChanges() の数', JSON.stringify(state.changes) === JSON.stringify({ rowCount: 3, cellCount: 4, addedCount: 1, removedCount: 2 }), state.changes);
    const nameCell = await page.evaluate(() => {
      const element = document.querySelector('.ssg-body-row[data-row-key="2"] .ssg-body-cell[data-ssg-col-key="name"]');
      const plain = document.querySelector('.ssg-body-row[data-row-key="3"] .ssg-body-cell[data-ssg-col-key="name"]');
      return { tip: element?.getAttribute('data-ssg-tooltip'), bg: getComputedStyle(element).backgroundColor, plainBg: getComputedStyle(plain).backgroundColor };
    });
    check('変更のセル: 色が付き、ツールチップは前の値', nameCell.tip === '変更(前: item-000002)' && nameCell.bg !== nameCell.plainBg, nameCell);
    const removed = await page.evaluate(() => {
      const cellElement = document.querySelector('.ssg-body-row--removed[data-row-key="4"] .ssg-body-cell[data-ssg-col-key="name"]');
      return {
        text: cellElement?.textContent?.trim() ?? null,
        decoration: cellElement ? getComputedStyle(cellElement).textDecorationLine : null,
        header: document.querySelector('.ssg-body-row--removed[data-row-key="4"] .ssg-row-header-cell')?.textContent ?? null,
      };
    });
    check('削除の行: 前の値・取り消し線・行番号の「−」と読み上げの名前', removed.text === 'item-000004' && removed.decoration === 'line-through' && removed.header === '−削除した行', removed);
    const placement = { r3: await rowBottom(page, 3), r4: await rowTop(page, 4), r4b: await rowBottom(page, 4), r5: await rowTop(page, 5) };
    check('削除の行は前の版のすぐ前の行(3)の次に並ぶ', Math.abs(placement.r3 - placement.r4) < 1 && Math.abs(placement.r4b - placement.r5) < 1, placement);
    // ハーネスは行番号がチェックボックス(名前「行 N を選択」)。
    const numbers = await page.evaluate(() => ['5', '9001'].map((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] .ssg-row-header-cell .ssg-row-checkbox`)?.getAttribute('aria-label') ?? null));
    check('削除の行は行番号を取らない(5 は 4 番・追加の 9001 は 10 番)', numbers[0] === '行 4 を選択' && numbers[1] === '行 10 を選択', numbers);
    const addedRow = await page.evaluate(() => {
      const row = document.querySelector('.ssg-body-row[data-row-key="9001"]');
      return { added: row?.classList.contains('ssg-body-row--added'), unsavedCells: row?.querySelectorAll('.ssg-body-cell--unsaved').length };
    });
    check('追加の行: .ssg-body-row--added・セルは変更の印なし', addedRow.added === true && addedRow.unsavedCells === 0, addedRow);
    await page.screenshot({ path: `${OUT}range-diff-${FRAMEWORK}-${BROWSER}-diff.png` });
  }

  // ── ▲ ▼ と goToNextChange ──
  {
    const sequence = [];
    for (let i = 0; i < 8; i += 1) {
      if (i < 2) {
        await page.locator('.ssg-bar-diff-nav-btn').nth(1).click();
      } else {
        await page.evaluate(() => window.__grid.goToNextChange());
      }
      await waitIdle(page, 250);
      sequence.push(await navState(page));
    }
    check(
      '▼ / goToNextChange は表示の順に回り、端から先頭へ戻る',
      JSON.stringify(sequence) === JSON.stringify(['2/name', 'row:4', '5/price', '5/note', 'row:7', '9001/note', '180/price', '2/name']),
      sequence,
    );
    // 追加(1.13.0 の点検 RD4-02): 回った先を aria-live で読み上げる(最後は先頭の変更 = 7 つのうちの 1 つ目)。
    const live = await page.evaluate(() =>
      [...document.querySelectorAll('[aria-live="polite"]')].map((element) => element.textContent ?? '').find((text) => text.includes('/ 7')) ?? null,
    );
    check('回った先を aria-live で読み上げる(「…(1 / 7)」)', typeof live === 'string' && /[((]1 \/ 7[))]\s*$/.test(live), live);
    // 180 の単価へ動いたときは見える所までスクロールしていた(戻る前にもう一度行って確かめる)。
    await page.evaluate(() => window.__grid.goToPrevChange());
    await waitIdle(page, 400);
    const visible = await page.evaluate(() => {
      const element = document.querySelector('.ssg-body-row[data-row-key="180"] .ssg-body-cell[data-ssg-col-key="price"]');
      const container = document.querySelector('.ssg-scroll-container');
      const scroller = container.getBoundingClientRect();
      const rect = element?.getBoundingClientRect();
      // 見える所 = スクロール領域の中(スクロールバーを除く。端の 1px の丸めは許す)。
      const bottom = scroller.top + container.clientTop + container.clientHeight;
      return { ok: rect ? rect.top >= scroller.top - 1 && rect.bottom <= bottom + 1 : false, top: rect?.top ?? null, bottom: rect?.bottom ?? null, scrollerTop: scroller.top, scrollerBottom: bottom };
    });
    check('▲ で先頭から末尾(遠くの 180 の単価)へ戻り、見える所までスクロール', (await navState(page)) === '180/price' && visible.ok, { at: await navState(page), visible });
    await page.locator('.ssg-bar-diff-nav-btn').nth(0).click();
    await waitIdle(page, 300);
    const focusOnButton = await page.evaluate(() => document.activeElement === document.querySelectorAll('.ssg-bar-diff-nav-btn')[0]);
    check('▲ を押した後もフォーカスはボタン(続けて押せる)', focusOnButton);
    check('追加の行へは今の列(単価)のまま移る', (await navState(page)) === '9001/price', await navState(page));
    // 削除の行の目印は、アクティブセルを動かすと外れる。
    await scrollTo(page, 0, 0);
    await page.evaluate(() => window.__grid.goToPrevChange());
    await waitIdle(page, 300);
    check('削除の行の目印(.ssg-body-row--change-target)', (await navState(page)) === 'row:7');
    await cell(page, await viewIndexOf(page, 8), 'name').click();
    await waitIdle(page, 200);
    check('セルを押すと目印が外れる', (await page.evaluate(() => document.querySelectorAll('.ssg-body-row--change-target').length)) === 0);
  }

  // ── 削除の行は読み飛ばす・アクティブセルにならない・コピーに入らない ──
  {
    await cell(page, await viewIndexOf(page, 3), 'name').click();
    await waitIdle(page, 150);
    await page.keyboard.press('ArrowDown');
    await waitIdle(page, 150);
    check('↓ は削除の行(4)を読み飛ばす', (await navState(page)) === '5/name', await navState(page));
    const removedIndex = await page.evaluate(() => Number(document.querySelector('.ssg-body-row--removed[data-row-key="4"]')?.getAttribute('data-row-index')));
    await page.locator('.ssg-body-row--removed[data-row-key="4"] .ssg-body-cell[data-ssg-col-key="name"]').first().click();
    await waitIdle(page, 200);
    const active = await page.evaluate(() => window.__grid.getActiveCell());
    check('削除の行を押してもアクティブセルにならない', active?.row !== removedIndex, { active, removedIndex });
    await page.evaluate(
      ([from, to, col]) => window.__grid.selectRange({ start: { row: from, col }, end: { row: to, col } }),
      [await viewIndexOf(page, 3), await viewIndexOf(page, 5), await page.evaluate(() => window.__grid.getColIndex('name'))],
    );
    await page.locator('.ssg-shell').first().focus();
    await page.keyboard.press('Control+c');
    await waitIdle(page, 200);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    check('コピーは削除の行を飛ばす', copied.replace(/\r/g, '').trim() === 'item-000003\nitem-000005', copied);
  }

  // ── 打ち直し・元に戻す ──
  {
    await clearEvents(page);
    await typeInto(page, await viewIndexOf(page, 2), 'name', 'item-000002');
    await diffConsistent(page, '2 の名前を前の値へ打ち直した');
    check('打ち直すと変更の数が減る', (await chipText(page)) === '追加 1 行・削除 2 行・変更 3 セル(2 行)', await chipText(page));
    await typeInto(page, await viewIndexOf(page, 1), 'name', 'new-name');
    check('別のセルを直すと増える', (await chipText(page)) === '追加 1 行・削除 2 行・変更 4 セル(3 行)', await chipText(page));
    await page.keyboard.press('Control+z');
    await waitIdle(page, 250);
    check('元に戻すと減る', (await chipText(page)) === '追加 1 行・削除 2 行・変更 3 セル(2 行)', await chipText(page));
    const notified = (await events(page, 'onChangesChange')).map((event) => event.payload);
    check('onChangesChange は変わるたびに 1 回(3 回)', notified.length === 3, notified);
    await page.keyboard.press('Control+y');
    await waitIdle(page, 250);
    await page.keyboard.press('Control+z');
    await waitIdle(page, 250);
  }

  // ── revertChanges と元に戻す ──
  {
    await page.evaluate(() => window.__grid.revertChanges());
    await waitIdle(page, 400);
    const reverted = await page.evaluate(() => {
      const rows = window.__rows();
      const base = window.__baseline;
      return { same: rows.length === base.length && rows.every((row, i) => row.id === base[i].id && JSON.stringify(row) === JSON.stringify(base[i])), removedRows: document.querySelectorAll('.ssg-body-row--removed').length };
    });
    check('revertChanges() で baseline と同じ行に(追加を消し・削除を戻し・変更を戻す)', reverted.same && reverted.removedRows === 0, reverted);
    const zero = await chipText(page);
    const disabled = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((button) => button.disabled));
    check('変更が無いと 0 件を出し ▲ ▼ は押せない', zero === '追加 0 行・削除 0 行・変更 0 セル(0 行)' && disabled.every(Boolean), { zero, disabled });
    check('変更が無いと goToNextChange() は false', (await page.evaluate(() => window.__grid.goToNextChange())) === false);
    await page.locator('.ssg-shell').first().focus();
    await page.keyboard.press('Control+z');
    await waitIdle(page, 400);
    await diffConsistent(page, 'revertChanges を元に戻した');
    check('revertChanges は 1 回の元に戻すで戻る', (await chipText(page)) === '追加 1 行・削除 2 行・変更 3 セル(2 行)', await chipText(page));
  }

  // ── changedOnly / showOriginal・並べ替え・絞り込み ──
  {
    await setTrack(page, { changedOnly: true, showOriginal: true });
    await waitIdle(page, 400);
    const keys = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')];
      return rows.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((row) => row.getAttribute('data-row-key'));
    });
    check('changedOnly: 変更のある行だけ(削除の行も)', JSON.stringify(keys) === JSON.stringify(['4', '5', '7', '9001', '180']), keys);
    check('changedOnly: エクスポートは削除の行を除く 3 行', (await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length)) === 3);
    const original = await page.evaluate(() => {
      const element = document.querySelector('.ssg-body-row[data-row-key="5"] .ssg-body-cell[data-ssg-col-key="note"]');
      const mark = element?.querySelector('.ssg-diff-original');
      const value = [...(element?.childNodes ?? [])].find((node) => node !== mark && node.textContent?.trim() === 'x');
      const valueRect = value ? (value.nodeType === 1 ? value.getBoundingClientRect() : (() => { const range = document.createRange(); range.selectNodeContents(value); return range.getBoundingClientRect(); })()) : null;
      return { text: mark?.textContent ?? null, decoration: mark ? getComputedStyle(mark).textDecorationLine : null, left: mark?.getBoundingClientRect().left ?? null, valueLeft: valueRect?.left ?? null };
    });
    check('showOriginal: 前の値を取り消し線で今の値の左に', original.text === 'note 4' && original.decoration === 'line-through' && original.left !== null && original.valueLeft !== null && original.left < original.valueLeft, original);
    await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'price', direction: 'asc' }] }));
    await waitIdle(page, 400);
    const sorted = await page.evaluate(() => {
      const base = new Map(window.__baseline.map((row) => [String(row.id), row]));
      const current = new Map(window.__rows().map((row) => [String(row.id), row]));
      const rows = [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      return rows.map((row) => {
        const key = row.getAttribute('data-row-key');
        const source = row.classList.contains('ssg-body-row--removed') ? base.get(key) : current.get(key);
        return [key, source?.price ?? null];
      });
    });
    const ascending = sorted.every((entry, i) => i === 0 || (sorted[i - 1][1] ?? -Infinity) <= (entry[1] ?? -Infinity));
    check('並べ替え: 削除の行も前の版の値で同じ順に並ぶ', sorted.length === 5 && ascending, sorted);
    await setTrack(page, {});
    await page.evaluate(() => window.__grid.applyState({ sort: [], filters: { globalText: 'item-000004' } }));
    await waitIdle(page, 500);
    const filtered = await page.evaluate(() => [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]')].map((row) => [row.getAttribute('data-row-key'), row.classList.contains('ssg-body-row--removed')]));
    check('絞り込み: 削除の行は前の版の値で当たる(「item-000004」)', JSON.stringify(filtered) === JSON.stringify([['4', true]]), filtered);
    await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }));
    await waitIdle(page, 500);
  }

  // ── スクロール(Solid 版の行の使い回し)・横 ──
  {
    for (const [top, left, name] of [
      [3000, 0, '縦に 3000px'],
      [5400, 500, '縦 5400px・横 500px'],
      [0, 0, '先頭へ戻した'],
    ]) {
      await scrollTo(page, top, left);
      await waitIdle(page, 300);
      await diffConsistent(page, name);
    }
  }

  // ── 保存済みにするは何もしない(警告は 1 回)・外す ──
  {
    const warns = () => page.evaluate(() => window.__errors.filter((line) => line.startsWith('[warn]') && line.includes('markChangesSaved')).length);
    await page.evaluate(() => {
      window.__grid.markChangesSaved();
      window.__grid.markChangesSaved();
    });
    await waitIdle(page, 200);
    check('markChangesSaved() は何もしない・開発時に 1 回警告', (await chipText(page)) === '追加 1 行・削除 2 行・変更 3 セル(2 行)' && (await warns()) === 1, { chip: await chipText(page), warns: await warns() });
    await page.evaluate(() => window.__setProps({ trackChanges: false }));
    await waitIdle(page, 400);
    const off = await page.evaluate(() => ({
      root: document.querySelector('.ssg-root')?.classList.contains('ssg-root--diff'),
      removed: document.querySelectorAll('.ssg-body-row--removed').length,
      chip: document.querySelector('.ssg-bar-chip--diff') !== null,
      marks: document.querySelectorAll('.ssg-body-cell--unsaved').length,
    }));
    check('trackChanges を外すと印・削除の行・チップが消える', off.root === false && off.removed === 0 && off.chip === false && off.marks === 0, off);
  }

  const errors = unexpectedPageErrors(pageErrors, EXPECTED_WARNINGS);
  check('差分の表示: 想定外のページのエラー・警告なし', errors.length === 0, errors.slice(0, 5));
  await close();
}

// ── 2 万行の比べ方・英語 ──
{
  const { page, close, pageErrors } = await open('basic', { query: 'n=20000&lang=en', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 600);
  const elapsed = await page.evaluate(async () => {
    const base = window.__rows().map((row) => ({ ...row }));
    window.__baseline = base;
    const next = base.map((row) => (row.id % 1000 === 0 ? { ...row, qty: -1 } : { ...row }));
    next.splice(500, 1);
    const start = performance.now();
    window.__setRows(next);
    window.__setProps({ trackChanges: { baseline: base, showRemoved: true } });
    const deadline = start + 10000;
    while (performance.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      const text = document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '';
      if (text.includes('20 cells')) break;
    }
    return performance.now() - start;
  });
  const chip = await chipText(page);
  check('2 万行(すべての行のオブジェクトを作り直し)を比べ終える', chip === '0 rows added, 1 row removed, 20 cells changed (20 rows)', { chip, elapsedMs: Math.round(elapsed) });
  check('2 万行を比べ終えるまで 3 秒未満(開発ビルド)', elapsed < 3000, Math.round(elapsed));
  check('英語: 文言に日本語が無い', !/[　-ヿ一-鿿]/.test(chip ?? ''), chip);
  const labels = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((button) => button.getAttribute('aria-label')));
  check('英語: ▲ ▼ の名前', JSON.stringify(labels) === JSON.stringify(['Previous change', 'Next change']), labels);
  // 1 つのセルを直したときは直した行だけを比べ直す(すぐに件数が変わる)。
  const editTime = await page.evaluate(async () => {
    const rows = window.__rows().slice();
    rows[1] = { ...rows[1], name: 'edited' };
    const start = performance.now();
    window.__setRows(rows);
    while (performance.now() - start < 3000) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if ((document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '').includes('21 cells')) break;
    }
    return performance.now() - start;
  });
  check('2 万行で 1 行だけ変えたときはすぐに数え直す(300ms 未満)', editTime < 300 && (await chipText(page))?.includes('21 cells changed (21 rows)'), { editMs: Math.round(editTime), chip: await chipText(page) });
  await diffConsistent(page, '2 万行');
  const errors = unexpectedPageErrors(pageErrors, EXPECTED_WARNINGS);
  check('2 万行: 想定外のページのエラー・警告なし', errors.length === 0, errors.slice(0, 5));
  await close();
}

summary();