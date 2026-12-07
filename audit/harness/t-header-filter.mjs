// 追加(1.17.0): 見出しのフィルター欄(headerFilters)と 2 つの条件(filterConditions)の実ブラウザでの確かめ。
//   ?s=basic(230 行)に __setProps で headerFilters / filterConditions を渡す。段の形(role・aria-rowindex・見出しと同じ位置と幅・
//   Tab の順に入らない・選ぶ型のボタン・欄の無い列の空のセル)/ 打つと 300ms 後に絞る(通知は 1 回)・Enter ですぐ・読めない式は
//   赤い枠で前の条件のまま・離れると元の書き方・× で外す / 数の式(範囲・全角)・日付の式(年の無い書き方)・複合の列 /
//   Esc は打ちかけを戻して表へ / キー(1 行目の ↑ で欄へ・Tab と Shift+Tab・↓・最後の欄の Tab・Alt+↓ でフィルター画面・
//   閉じたら欄へ戻る)/ フィルター画面の 2 つ目の条件(または)と欄の要約・要約を押すと開く・× / 条件のボタン(で始まる・空白)/
//   欄の中の貼り付けは表へ効かない / 日本語の変換中は絞らない(Chromium の CDP)/ 縦に流しても見出しの下に留まる・固定行と
//   列のグループの下 / 横に流しても欄のフォーカスが残り位置が戻らない(B-1)/ live の列のドラッグで欄も付いてくる(B-2)/
//   強制カラーの枠(B-4)/ serverSide の問い合わせ / 英語の条件のボタン / 開発時のエラーが無いこと。
//   React 版と Solid 版(SSG_AUDIT_FRAMEWORK=solid)の両方で回す。スクリーンショットは .out/header-filter-*.png。
import { open, check, skip, summary, OUT, FRAMEWORK, BROWSER, SUPPORTS, unexpectedPageErrors, waitIdle, focusGrid, header, pasteText, events, clearEvents } from './pw.mjs';

const tag = `${FRAMEWORK}-${BROWSER}`;
// 打ってから絞るまでの待ち(300ms)を確かめられるのは、キーの送りが速い Chromium(CDP)だけ(WebDriver は往復が遅い)。
const TIMING = BROWSER === 'chromium';

const viewCount = (page) => page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
const columnFilters = (page) => page.evaluate(() => window.__grid.getState().filters.columnFilters);
const waitCount = (page, n, timeout = 4000) =>
  page.waitForFunction((c) => window.__grid.getExportData({ scope: 'view' }).rows.length === c, n, { timeout }).catch(() => {});
// 今の行のうち式に当たる行の数(期待値)。
const countWhere = (page, source) =>
  page.evaluate((src) => {
    const fn = new Function('r', `return (${src});`);
    return window.__rows().filter(fn).length;
  }, source);
const clearFilters = async (page) => {
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
  await waitIdle(page, 250);
};
const field = (page, key) => page.locator(`.ssg-header-filter-row [data-ssg-header-filter-key="${key}"] [data-ssg-header-filter-primary]`).first();
const clickField = async (page, key) => {
  await field(page, key).click();
  await waitIdle(page, 80);
};
// フォーカスのある所: 欄の列のキー / '#grid'(表)/ そのほかの要素のクラス。
const focusedAt = (page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    const cell = active?.closest?.('.ssg-header-filter-row [data-ssg-header-filter-key]');
    if (cell) return cell.getAttribute('data-ssg-header-filter-key');
    if (active?.closest?.('.ssg-root') && !active.closest('.ssg-header-filter-row')) return '#grid';
    return active ? `${active.tagName.toLowerCase()}.${active.className}` : null;
  });
const fieldInfo = (page, key) =>
  page.evaluate((k) => {
    const cell = document.querySelector(`.ssg-header-filter-row [data-ssg-header-filter-key="${k}"]`);
    const input = cell?.querySelector('input.ssg-header-filter-input');
    const summaryEl = cell?.querySelector('.ssg-header-filter-summary');
    return {
      exists: cell !== null,
      value: input?.value ?? null,
      invalid: input?.classList.contains('ssg-header-filter-input--invalid') ?? false,
      ariaInvalid: input?.getAttribute('aria-invalid') ?? null,
      tooltip: input?.getAttribute('data-ssg-tooltip') ?? null,
      summary: summaryEl?.textContent ?? null,
      choice: summaryEl?.classList.contains('ssg-header-filter-summary--choice') ?? false,
      active: cell?.hasAttribute('data-ssg-filter-active') ?? false,
      clear: cell?.querySelector('.ssg-header-filter-clear') != null,
    };
  }, key);
const popoverInfo = (page) =>
  page.evaluate(() => {
    const pop = document.querySelector('.ssg-filter-popover');
    if (!pop) return null;
    const r = pop.getBoundingClientRect();
    return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), second: pop.querySelector('.ssg-filter-second') !== null, joins: [...pop.querySelectorAll('.ssg-filter-join-btn')].map((b) => b.getAttribute('aria-pressed')) };
  });
const rectOf = (page, selector) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) } : null;
  }, selector);
const setSelect = (page, selector, value) =>
  page.evaluate(
    ({ selector, value }) => {
      const el = document.querySelector(selector);
      el.value = value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { selector, value },
  );
// 欄の中の文字を選んで消す(Ctrl+A は欄の中の全選択)。
const clearTyped = async (page) => {
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
};

// ── 段の形・打つ・式・Esc・キー・フィルター画面 ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230', viewport: { width: 1500, height: 800 } });
  await page.evaluate(() => window.__setProps({ headerFilters: true, filterConditions: 2 }));
  await waitIdle(page, 300);
  const total = await viewCount(page);

  // 段の形。
  const shape = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-header-filter-row')];
    const body0 = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]');
    const keys = ['id', 'name', 'qty', 'price', 'category', 'date', 'active', 'note', 'score', 'custom', 'status'];
    const misaligned = [];
    const colIndexMismatch = [];
    for (const key of keys) {
      const f = document.querySelector(`.ssg-header-filter-row [data-ssg-header-filter-key="${key}"]`);
      const h = document.querySelector(`.ssg-header-cell[data-ssg-col-key="${key}"]`);
      if (!f || !h) {
        misaligned.push(`${key}: なし`);
        continue;
      }
      const a = f.getBoundingClientRect();
      const b = h.getBoundingClientRect();
      if (Math.abs(a.left - b.left) > 1 || Math.abs(a.width - b.width) > 1 || Math.abs(a.top - b.bottom) > 1) misaligned.push(`${key}: ${Math.round(a.left)}/${Math.round(b.left)} ${Math.round(a.width)}/${Math.round(b.width)} ${Math.round(a.top)}/${Math.round(b.bottom)}`);
      if (f.getAttribute('aria-colindex') !== h.getAttribute('aria-colindex') || f.getAttribute('role') !== 'columnheader') colIndexMismatch.push(key);
    }
    const focusables = rows.flatMap((row) => [...row.querySelectorAll('input, button, select')]);
    return {
      panes: rows.map((row) => row.getAttribute('data-pane')).sort(),
      roles: rows.every((row) => row.getAttribute('role') === 'row'),
      ariaRowIndex: [...new Set(rows.map((row) => row.getAttribute('aria-rowindex')))],
      bodyAriaRowIndex: body0?.getAttribute('aria-rowindex') ?? null,
      rowCount: document.querySelector('[role="grid"], [role="treegrid"]')?.getAttribute('aria-rowcount') ?? null,
      misaligned,
      colIndexMismatch,
      tabbable: focusables.filter((el) => el.tabIndex !== -1).map((el) => el.className),
      headerQtyMatches: document.querySelectorAll('.ssg-header-cell[data-ssg-col-key="qty"]').length,
      nameLabel: document.querySelector('[data-ssg-header-filter-key="name"] input')?.getAttribute('aria-label') ?? null,
      empty: ['active', 'custom'].map((k) => document.querySelector(`[data-ssg-header-filter-key="${k}"]`)?.classList.contains('ssg-header-filter-cell--empty') ?? false),
      emptyHasControls: ['active', 'custom'].some((k) => document.querySelector(`[data-ssg-header-filter-key="${k}"]`)?.querySelector('input, button, select') != null),
    };
  });
  check('段: 左・中央・右のペインに role="row" の段(aria-rowindex 2、表の 1 行目は 3)', JSON.stringify(shape.panes) === JSON.stringify(['center', 'left', 'right']) && shape.roles && JSON.stringify(shape.ariaRowIndex) === '["2"]' && shape.bodyAriaRowIndex === '3', JSON.stringify(shape));
  check('段: 表の aria-rowcount に段を数える(230 行 + 見出し + 段)', shape.rowCount === String(total + 2), shape.rowCount);
  check('段: 欄のセルは列見出しの真下で同じ左端と幅・同じ aria-colindex の columnheader', shape.misaligned.length === 0 && shape.colIndexMismatch.length === 0, JSON.stringify({ misaligned: shape.misaligned, colIndexMismatch: shape.colIndexMismatch }));
  check('段: 欄は Tab の順に入らない(すべて tabindex=-1)・欄の名前「名前 のフィルター」', shape.tabbable.length === 0 && shape.nameLabel === '名前 のフィルター', JSON.stringify(shape.tabbable));
  check('段: filterType の無い列は中身の無い空のセル・列見出しのロケーターは 1 つだけ', shape.empty.every(Boolean) && !shape.emptyHasControls && shape.headerQtyMatches === 1, JSON.stringify(shape));
  const category = await fieldInfo(page, 'category');
  const status = await fieldInfo(page, 'status');
  check('段: set / select の列は「すべて」の選ぶ型のボタン', category.choice && category.summary?.trim() === 'すべて' && status.choice && status.summary?.trim() === 'すべて', JSON.stringify({ category, status }));
  await page.screenshot({ path: `${OUT}header-filter-${tag}-row.png` });

  // 打つと 300ms 後に絞る(通知は 1 回)。
  await clearEvents(page);
  await clickField(page, 'name');
  await page.keyboard.type('item-00001');
  const early = await viewCount(page);
  const nameExpected = await countWhere(page, "String(r.name).toLowerCase().includes('item-00001')");
  await waitCount(page, nameExpected);
  const afterName = await viewCount(page);
  if (TIMING) check('文字: 打った直後はまだ絞らない(300ms 待つ)', early === total, `${early} / ${total}`);
  else skip('文字: 打った直後はまだ絞らない(300ms 待つ)', 'キーの送りの往復が遅い');
  const nameFilters = await columnFilters(page);
  const filterEvents = (await events(page, 'onFiltersChange')).length;
  check('文字: 待った後に「含む」で絞る(記述子は 1.16 と同じ形 = mode なし)・onFiltersChange は 1 回', afterName === nameExpected && nameExpected === 10 && JSON.stringify(nameFilters.name) === JSON.stringify({ kind: 'text', value: 'item-00001' }) && filterEvents === 1, JSON.stringify({ afterName, nameExpected, name: nameFilters.name, filterEvents }));
  const nameField = await fieldInfo(page, 'name');
  check('文字: 条件の掛かった欄に data-ssg-filter-active と ×・フォーカスは欄のまま', nameField.active && nameField.clear && (await focusedAt(page)) === 'name', JSON.stringify(nameField));

  // Enter ですぐ絞る・欄に留まる。
  await clickField(page, 'price');
  await page.keyboard.type('>500');
  await page.keyboard.press('Enter');
  await waitIdle(page, 60);
  const enterCount = await viewCount(page);
  const priceExpected = await countWhere(page, "String(r.name).toLowerCase().includes('item-00001') && r.price > 500");
  await waitCount(page, priceExpected);
  if (TIMING) check('数: Enter ですぐ絞る(300ms を待たない)', enterCount === priceExpected, `${enterCount} / ${priceExpected}`);
  else skip('数: Enter ですぐ絞る(300ms を待たない)', 'キーの送りの往復が遅い');
  check('数: >500 で絞り、ほかの列の条件と「かつ」・欄に留まる', (await viewCount(page)) === priceExpected && (await focusedAt(page)) === 'price', `${await viewCount(page)} / ${priceExpected}`);

  // 読めない式は前の条件のまま・赤い枠・離れると元の書き方。
  await clearTyped(page);
  await page.keyboard.type('>abc');
  await waitIdle(page, 450);
  const invalid = await fieldInfo(page, 'price');
  const invalidFilters = await columnFilters(page);
  check(
    '数: 読めない式は赤い枠・aria-invalid・書き方の例で、絞り込みは前の条件(>500)のまま',
    invalid.invalid && invalid.ariaInvalid === 'true' && (invalid.tooltip ?? '').includes('数の条件として読めません') && invalidFilters.price?.parsed?.operator === '>' && invalidFilters.price.parsed.value === 500 && (await viewCount(page)) === priceExpected,
    JSON.stringify({ invalid, price: invalidFilters.price }),
  );
  await page.screenshot({ path: `${OUT}header-filter-${tag}-invalid.png` });
  await page.locator('.ssg-body-row[data-row-index="0"] .ssg-body-cell[data-ssg-col-key="note"]').first().click();
  await waitIdle(page, 200);
  const reverted = await fieldInfo(page, 'price');
  check('数: 欄を離れると前の条件の書き方(>500)に戻り、赤い枠も消える', reverted.value === '>500' && !reverted.invalid, JSON.stringify(reverted));

  // × で列の条件を外し、欄へフォーカス。
  await page.locator('[data-ssg-header-filter-key="price"] .ssg-header-filter-clear').first().click();
  await waitCount(page, nameExpected);
  await waitIdle(page, 120);
  const cleared = await fieldInfo(page, 'price');
  check('×: 列の条件を外して欄を空に・フォーカスは欄へ', (await viewCount(page)) === nameExpected && cleared.value === '' && !cleared.active && (await columnFilters(page)).price === undefined && (await focusedAt(page)) === 'price', JSON.stringify(cleared));

  // 数の範囲・全角。
  await clearFilters(page);
  await clickField(page, 'qty');
  await page.keyboard.type('10..20');
  await page.keyboard.press('Enter');
  const qtyExpected = await countWhere(page, 'r.qty !== null && r.qty >= 10 && r.qty <= 20');
  await waitCount(page, qtyExpected);
  const qtyFilter = (await columnFilters(page)).qty;
  check('複合(numberSet): 10..20 は両端を含む範囲・選んだ値は持たない', (await viewCount(page)) === qtyExpected && qtyFilter?.kind === 'numberSet' && qtyFilter.condition?.mode === 'range' && qtyFilter.set === null, JSON.stringify({ count: await viewCount(page), qtyExpected, qtyFilter }));
  await clearTyped(page);
  await page.keyboard.type('＞＝９５０');
  await page.keyboard.press('Enter');
  const wideExpected = await countWhere(page, 'r.qty !== null && r.qty >= 950');
  await waitCount(page, wideExpected);
  await page.keyboard.press('Tab');
  await waitIdle(page, 150);
  const qtyNormalized = await fieldInfo(page, 'qty');
  check('数: 全角の ＞＝９５０ を >=950 と読み、離れると半角の書き方に直す', (await viewCount(page)) === wideExpected && qtyNormalized.value === '>=950', JSON.stringify({ count: await viewCount(page), wideExpected, qtyNormalized }));

  // 日付の式(年の無い書き方は今年)・> は読めない。
  await clearFilters(page);
  await clickField(page, 'date');
  await page.keyboard.type('3/1..3/31');
  await page.keyboard.press('Enter');
  const year = new Date().getFullYear();
  const dateExpected = await countWhere(page, `r.date >= '${year}-03-01' && r.date <= '${year}-03-31'`);
  await waitCount(page, dateExpected);
  const dateFilter = (await columnFilters(page)).date;
  check('日付(dateSet): 3/1..3/31 は今年の 3 月(両端を含む)', (await viewCount(page)) === dateExpected && dateExpected > 0 && dateFilter?.kind === 'dateSet' && dateFilter.set === null, JSON.stringify({ count: await viewCount(page), dateExpected, dateFilter }));
  await page.keyboard.press('Tab');
  await waitIdle(page, 150);
  check('日付: 離れると YYYY-MM-DD..YYYY-MM-DD の書き方に直す', (await fieldInfo(page, 'date')).value === `${year}-03-01..${year}-03-31`, (await fieldInfo(page, 'date')).value);
  await clickField(page, 'date');
  await clearTyped(page);
  await page.keyboard.type('>3/1');
  await waitIdle(page, 450);
  const dateInvalid = await fieldInfo(page, 'date');
  check('日付: > は読めない式(日付の書き方の例)で前の条件のまま', dateInvalid.invalid && (dateInvalid.tooltip ?? '').includes('日付の条件として読めません') && (await viewCount(page)) === dateExpected, JSON.stringify(dateInvalid));
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  // 複合の文字(textSet)。
  await clearFilters(page);
  await clickField(page, 'note');
  await page.keyboard.type('NOTE 1');
  await page.keyboard.press('Enter');
  const noteExpected = await countWhere(page, "String(r.note).toLowerCase().includes('note 1')");
  await waitCount(page, noteExpected);
  check('複合(textSet): 大文字と小文字を区別せず含む行', (await viewCount(page)) === noteExpected && noteExpected > 0, `${await viewCount(page)} / ${noteExpected}`);

  // Esc: 打ちかけを戻して表へ(アクティブセルはそのまま)。
  await clearFilters(page);
  await page.evaluate(() => window.__grid.selectCell(5, 2));
  await clickField(page, 'name');
  await page.keyboard.type('zzz');
  await page.keyboard.press('Escape');
  await waitIdle(page, 450);
  const escField = await fieldInfo(page, 'name');
  const escActive = await page.evaluate(() => window.__grid.getActiveCell());
  check('Esc: 打ちかけを戻し(絞らない)、フォーカスは表・アクティブセルはそのまま', escField.value === '' && (await viewCount(page)) === total && (await focusedAt(page)) === '#grid' && escActive?.row === 5 && escActive.col === 2, JSON.stringify({ escField, escActive, focus: await focusedAt(page) }));

  // キー: 1 行目の ↑ で欄へ・Tab の順・最後の欄の Tab・Shift+Tab・↓。
  await page.evaluate(() => window.__grid.selectCell(0, 1));
  await focusGrid(page);
  await page.keyboard.press('ArrowUp');
  await waitIdle(page, 100);
  const up = await focusedAt(page);
  const order = [up];
  for (let i = 0; i < 7; i += 1) {
    await page.keyboard.press('Tab');
    await waitIdle(page, 60);
    order.push(await focusedAt(page));
  }
  check('キー: 1 行目の ↑ で同じ列の欄へ・Tab は欄の無い列を飛ばして次の欄(固定列のペインも)', JSON.stringify(order) === JSON.stringify(['name', 'qty', 'price', 'category', 'date', 'note', 'score', 'status']), JSON.stringify(order));
  await page.keyboard.press('Tab');
  await waitIdle(page, 120);
  const afterLast = { focus: await focusedAt(page), active: await page.evaluate(() => window.__grid.getActiveCell()) };
  check('キー: 最後の欄の Tab は表の 1 行目の最初の列へ', afterLast.focus === '#grid' && afterLast.active?.row === 0 && afterLast.active.col === 0, JSON.stringify(afterLast));
  await page.evaluate(() => window.__grid.selectCell(0, 0));
  await focusGrid(page);
  await page.keyboard.press('ArrowUp');
  await waitIdle(page, 80);
  const atFirst = await focusedAt(page);
  await page.keyboard.press('Shift+Tab');
  await waitIdle(page, 120);
  check('キー: 最初の欄(固定列 ID)の Shift+Tab は表へ(アクティブセルはそのまま)', atFirst === 'id' && (await focusedAt(page)) === '#grid' && (await page.evaluate(() => window.__grid.getActiveCell()))?.col === 0, atFirst);
  await clickField(page, 'price');
  await page.keyboard.press('ArrowDown');
  await waitIdle(page, 120);
  const down = { focus: await focusedAt(page), active: await page.evaluate(() => window.__grid.getActiveCell()) };
  check('キー: 欄の ↓ は表の 1 行目の同じ列へ', down.focus === '#grid' && down.active?.row === 0 && down.active.col === 3, JSON.stringify(down));

  // Alt+↓ でフィルター画面・欄の下に開く・Esc で欄へ戻る(B-5)。
  await clickField(page, 'qty');
  await page.keyboard.press('Alt+ArrowDown');
  await waitIdle(page, 350);
  const pop = await popoverInfo(page);
  const qtyCell = await rectOf(page, '.ssg-header-filter-row [data-ssg-header-filter-key="qty"]');
  // 見出しのボタンから開いたときと同じく、右端を欄のセルの右端にそろえる。
  check('Alt+↓: その列のフィルター画面を欄のセルの下に開く(右端をそろえる)', pop !== null && qtyCell !== null && pop.top >= qtyCell.bottom - 2 && pop.top <= qtyCell.bottom + 16 && Math.abs(pop.right - qtyCell.right) <= 2, JSON.stringify({ pop, qtyCell }));
  await page.keyboard.press('Escape');
  await waitIdle(page, 300);
  check('Alt+↓: Esc で閉じるとフォーカスは開いた欄へ戻る', (await popoverInfo(page)) === null && (await focusedAt(page)) === 'qty', await focusedAt(page));

  // 選ぶ型のボタンを押すとフィルター画面・閉じるとボタンへ。
  await clickField(page, 'category');
  await waitIdle(page, 350);
  const catPop = await popoverInfo(page);
  const catExpanded = await page.evaluate(() => document.querySelector('[data-ssg-header-filter-key="category"] .ssg-header-filter-summary')?.getAttribute('aria-expanded'));
  check('選ぶ型: 押すとフィルター画面を開く(aria-expanded=true)', catPop !== null && catExpanded === 'true', JSON.stringify({ catPop, catExpanded }));
  await page.keyboard.press('Escape');
  await waitIdle(page, 300);
  check('選ぶ型: Esc で閉じるとフォーカスはボタンへ戻る', (await popoverInfo(page)) === null && (await focusedAt(page)) === 'category', await focusedAt(page));
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { category: { kind: 'set', values: ['A', 'B'] } } } }));
  await waitIdle(page, 250);
  check('選ぶ型: 値を選ぶとボタンは「2 件」', (await fieldInfo(page, 'category')).summary?.trim() === '2 件', (await fieldInfo(page, 'category')).summary);

  // フィルター画面の 2 つ目の条件(または)→ 欄は要約・押すと開く・×。
  await clearFilters(page);
  await clickField(page, 'price');
  await page.keyboard.press('Alt+ArrowDown');
  await waitIdle(page, 350);
  await setSelect(page, '.ssg-filter-popover select.ssg-filter-select', 'lt');
  await waitIdle(page, 80);
  await page.locator('.ssg-filter-popover input.ssg-filter-input').first().click();
  await page.keyboard.type('100');
  await page.locator('.ssg-filter-popover .ssg-filter-add-cond').first().click();
  await waitIdle(page, 150);
  await page.locator('.ssg-filter-popover .ssg-filter-join-btn').nth(1).click();
  await waitIdle(page, 80);
  await setSelect(page, '.ssg-filter-popover .ssg-filter-second select.ssg-filter-select', 'gte');
  await waitIdle(page, 80);
  await page.locator('.ssg-filter-popover .ssg-filter-second input.ssg-filter-input').first().click();
  await page.keyboard.type('900');
  await page.screenshot({ path: `${OUT}header-filter-${tag}-second.png` });
  await page.locator('.ssg-filter-popover .ssg-filter-btn-primary').first().click();
  await waitIdle(page, 300);
  const orExpected = await countWhere(page, 'r.price < 100 || r.price >= 900');
  await waitCount(page, orExpected);
  const orFilter = (await columnFilters(page)).price;
  check('2 つの条件: 「100 未満 または 900 以上」で絞り、記述子に second(join: or)', (await viewCount(page)) === orExpected && orFilter?.second?.join === 'or' && orFilter.second.condition?.operator === '>=', JSON.stringify({ count: await viewCount(page), orExpected, orFilter }));
  const priceSummary = await fieldInfo(page, 'price');
  check('2 つの条件: 欄は「または」でつないだ要約(打てない)と ×', priceSummary.summary !== null && !priceSummary.choice && priceSummary.summary.includes('または') && priceSummary.value === null && priceSummary.clear && priceSummary.active, JSON.stringify(priceSummary));
  await page.screenshot({ path: `${OUT}header-filter-${tag}-summary.png` });
  await clickField(page, 'price');
  await waitIdle(page, 350);
  const summaryPop = await popoverInfo(page);
  check('2 つの条件: 要約を押すとフィルター画面に 2 つ目の条件と「または」', summaryPop?.second === true && JSON.stringify(summaryPop.joins) === '["false","true"]', JSON.stringify(summaryPop));
  await page.keyboard.press('Escape');
  await waitIdle(page, 300);
  check('2 つの条件: Esc で閉じるとフォーカスは要約へ戻る', (await focusedAt(page)) === 'price', await focusedAt(page));
  await page.locator('[data-ssg-header-filter-key="price"] .ssg-header-filter-clear').first().click();
  await waitCount(page, total);
  await waitIdle(page, 150);
  const afterSummaryClear = await fieldInfo(page, 'price');
  check('2 つの条件: × で列の条件を外し、欄は打てる形に戻る', (await viewCount(page)) === total && afterSummaryClear.value === '' && afterSummaryClear.summary === null && (await focusedAt(page)) === 'price', JSON.stringify(afterSummaryClear));

  // 欄の中の貼り付け・コピーは表へ効かない。
  const before = await page.evaluate(() => JSON.stringify(window.__rows().slice(0, 3)));
  await page.evaluate(() => window.__grid.selectCell(0, 1));
  await clickField(page, 'name');
  await pasteText(page, 'a\tb\nc\td');
  await waitIdle(page, 450);
  const after = await page.evaluate(() => JSON.stringify(window.__rows().slice(0, 3)));
  check('欄の中の貼り付けは表のセルを書き換えない', before === after, (await fieldInfo(page, 'name')).value);
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  check('開発時のエラーや警告が出ない(段の形・打つ・フィルター画面)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).concat(await page.evaluate(() => window.__errors)).slice(0, 4).join(' | '));
  await close();
}

// ── 条件のボタン(operators)・英語 ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230', viewport: { width: 1500, height: 800 } });
  await page.evaluate(() => window.__setProps({ headerFilters: { operators: true } }));
  await waitIdle(page, 300);
  const faces = await page.evaluate(() =>
    Object.fromEntries(
      ['id', 'name', 'qty', 'date', 'category', 'status'].map((k) => [k, document.querySelector(`[data-ssg-header-filter-key="${k}"] .ssg-header-filter-operator-face`)?.textContent ?? null]),
    ),
  );
  check('条件のボタン: 数は「=」・文字は「を含む」・日付は「=」、選ぶ型の列には出さない', faces.id === '=' && faces.qty === '=' && faces.name === 'を含む' && faces.date === '=' && faces.category === null && faces.status === null, JSON.stringify(faces));
  await page.screenshot({ path: `${OUT}header-filter-${tag}-operators.png` });
  // で始まる。
  await setSelect(page, '[data-ssg-header-filter-key="name"] .ssg-header-filter-operator-select', 'startsWith');
  await waitIdle(page, 150);
  const afterOperator = await focusedAt(page);
  await page.keyboard.type('item-0001');
  await page.keyboard.press('Enter');
  const startsExpected = await countWhere(page, "String(r.name).toLowerCase().startsWith('item-0001')");
  await waitCount(page, startsExpected);
  const startsFilter = (await columnFilters(page)).name;
  check('条件のボタン: 「で始まる」を選ぶと欄へ戻り、打った文字で始まる行(mode: startsWith)', afterOperator === 'name' && (await viewCount(page)) === startsExpected && startsFilter?.mode === 'startsWith', JSON.stringify({ afterOperator, count: await viewCount(page), startsExpected, startsFilter }));
  // 空白: 打たずに絞る。
  await setSelect(page, '[data-ssg-header-filter-key="qty"] .ssg-header-filter-operator-select', 'blank');
  await waitIdle(page, 300);
  const blankExpected = await countWhere(page, "String(r.name).toLowerCase().startsWith('item-0001') && r.qty === null");
  await waitCount(page, blankExpected);
  const qtyBlank = await page.evaluate(() => {
    const input = document.querySelector('[data-ssg-header-filter-key="qty"] input');
    return { readOnly: input?.readOnly ?? null, placeholder: input?.placeholder ?? null };
  });
  check('条件のボタン: 「空白」は打たずに絞り、欄は読み取り専用で条件の名前', (await viewCount(page)) === blankExpected && qtyBlank.readOnly === true && qtyBlank.placeholder === '空白', JSON.stringify({ count: await viewCount(page), blankExpected, qtyBlank }));
  check('開発時のエラーや警告が出ない(条件のボタン)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
}
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230&lang=en', viewport: { width: 1500, height: 800 } });
  await page.evaluate(() => window.__setProps({ headerFilters: { operators: true } }));
  await waitIdle(page, 300);
  const en = await page.evaluate(() => {
    const cell = document.querySelector('[data-ssg-header-filter-key="name"]');
    const face = cell?.querySelector('.ssg-header-filter-operator-face');
    const input = cell?.querySelector('input.ssg-header-filter-input');
    return {
      label: input?.getAttribute('aria-label') ?? null,
      face: face?.textContent ?? null,
      faceClipped: face ? face.scrollWidth > face.clientWidth + 1 : null,
      inputWidth: input ? Math.round(input.getBoundingClientRect().width) : null,
      choice: document.querySelector('[data-ssg-header-filter-key="category"] .ssg-header-filter-summary')?.textContent?.trim() ?? null,
    };
  });
  // 列の名前はハーネスの日本語のまま(「{column} filter」)。狭い列(約 110px 以下)では「Cont…」のように切れ、名前はツールチップと一覧で読む。
  check('英語: 欄の名前・選ぶ型のボタン「All」・160px の列の文字の条件のボタンは切れずに読める', en.label === '名前 filter' && en.choice === 'All' && en.faceClipped === false && (en.inputWidth ?? 0) >= 60, JSON.stringify(en));
  await page.screenshot({ path: `${OUT}header-filter-${tag}-en.png` });
  check('開発時のエラーや警告が出ない(英語)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
}

// ── 日本語の変換中は絞らない(Chromium の CDP)──
if (SUPPORTS.cdp) {
  const { page, pageErrors, close } = await open('basic', { query: 'n=230' });
  await page.evaluate(() => window.__setProps({ headerFilters: true }));
  await waitIdle(page, 300);
  const total = await viewCount(page);
  await clickField(page, 'note');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'の', selectionStart: 1, selectionEnd: 1 });
  await cdp.send('Input.imeSetComposition', { text: 'のて', selectionStart: 2, selectionEnd: 2 });
  await waitIdle(page, 600);
  const composing = { count: await viewCount(page), filters: await columnFilters(page) };
  await cdp.send('Input.insertText', { text: 'note' });
  const committedExpected = await countWhere(page, "String(r.note).toLowerCase().includes('note')");
  await waitCount(page, committedExpected);
  check('IME: 変換中は 600ms 待っても絞らず、確定した文字で絞る', composing.count === total && composing.filters.note === undefined && (await viewCount(page)) === committedExpected, JSON.stringify({ composing, after: await viewCount(page), committedExpected }));
  check('開発時のエラーや警告が出ない(IME)', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
} else {
  skip('IME: 変換中は 600ms 待っても絞らず、確定した文字で絞る', 'CDP の IME が無い');
}

// ── 縦に流す・固定行・列のグループ・高さ ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230' });
  await page.evaluate(() => window.__setProps({ headerFilters: true, headerFilterHeight: 36 }));
  await waitIdle(page, 300);
  await page.evaluate(() => {
    document.querySelector('.ssg-scroll-container').scrollTop = 2000;
  });
  await waitIdle(page, 250);
  const stuck = { header: await rectOf(page, '.ssg-center-pane .ssg-header-row'), filter: await rectOf(page, '.ssg-center-pane .ssg-header-filter-row'), scroller: await rectOf(page, '.ssg-scroll-container') };
  check('縦: 流しても段は列見出しの真下に留まる・高さは headerFilterHeight', stuck.filter !== null && stuck.header !== null && Math.abs(stuck.filter.top - stuck.header.bottom) <= 1 && stuck.filter.height === 36 && stuck.header.top >= stuck.scroller.top - 1, JSON.stringify(stuck));
  // 固定行(上)は段の下。
  await page.evaluate(() => {
    const base = window.__rows()[0];
    window.__setProps({ pinnedTopRows: [{ ...base, id: -1, name: '上1' }] });
  });
  await waitIdle(page, 300);
  const pinned = { filter: await rectOf(page, '.ssg-center-pane .ssg-header-filter-row'), pinned: await rectOf(page, '.ssg-center-pane .ssg-pinned-rows--top') };
  check('固定行: 上の固定行は段の真下', pinned.pinned !== null && pinned.filter !== null && Math.abs(pinned.pinned.top - pinned.filter.bottom) <= 1, JSON.stringify(pinned));
  // 列のグループ: 段はグループの行と列見出しの下・aria-rowindex は段の数ぶん下がる。
  await page.evaluate(() => window.__setProps({ pinnedTopRows: undefined, columnGroups: [{ key: 'item', title: '商品', children: ['id', 'name'] }, { key: 'sales', title: '売上', children: [{ key: 'amount', title: '金額', children: ['qty', 'price'] }, 'category'] }] }));
  await page.evaluate(() => {
    document.querySelector('.ssg-scroll-container').scrollTop = 0;
  });
  await waitIdle(page, 300);
  const grouped = await page.evaluate(() => {
    const headerRows = [...document.querySelectorAll('.ssg-center-pane .ssg-header-row')];
    const leafRow = headerRows.at(-1);
    const filter = document.querySelector('.ssg-center-pane .ssg-header-filter-row');
    return {
      filterIndex: filter?.getAttribute('aria-rowindex') ?? null,
      leafIndex: leafRow?.getAttribute('aria-rowindex') ?? null,
      bodyIndex: document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]')?.getAttribute('aria-rowindex') ?? null,
      gap: filter && leafRow ? Math.round(filter.getBoundingClientRect().top - leafRow.getBoundingClientRect().bottom) : null,
    };
  });
  check('列のグループ: 段は列見出しの行の下(aria-rowindex は見出しの段の次)', grouped.gap !== null && Math.abs(grouped.gap) <= 1 && Number(grouped.filterIndex) === Number(grouped.leafIndex) + 1 && Number(grouped.bodyIndex) === Number(grouped.filterIndex) + 1, JSON.stringify(grouped));
  await page.screenshot({ path: `${OUT}header-filter-${tag}-groups.png` });
  check('開発時のエラーや警告が出ない(縦・固定行・グループ)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
}

// ── 横に流しても欄のフォーカスが残る(B-1)──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230&wide=40', viewport: { width: 1200, height: 700 } });
  await page.evaluate(() => window.__setProps({ headerFilters: true }));
  await waitIdle(page, 300);
  await clickField(page, 'name');
  await page.keyboard.type('item');
  const steps = [];
  for (let i = 1; i <= 8; i += 1) {
    await page.evaluate((left) => {
      document.querySelector('.ssg-scroll-container').scrollLeft = left;
    }, i * 400);
    await waitIdle(page, 90);
    steps.push(await page.evaluate(() => Math.round(document.querySelector('.ssg-scroll-container').scrollLeft)));
  }
  const kept = { focus: await focusedAt(page), value: (await fieldInfo(page, 'name')).value };
  check('横: 欄にフォーカスのまま右へ流しても位置が戻らず、欄のフォーカスと打ちかけが残る', steps.every((left, i) => left === (i + 1) * 400) && kept.focus === 'name' && kept.value === 'item', JSON.stringify({ steps, kept }));
  await page.evaluate(() => {
    document.querySelector('.ssg-scroll-container').scrollLeft = 0;
  });
  await waitIdle(page, 200);
  check('横: 戻すと欄はそのまま(打ちかけも)', (await focusedAt(page)) === 'name' && (await fieldInfo(page, 'name')).value === 'item', await focusedAt(page));
  await page.keyboard.press('Escape');
  check('開発時のエラーや警告が出ない(横)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
}

// ── live の列のドラッグで欄も付いてくる(B-2)──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230' });
  await page.evaluate(() => window.__setProps({ headerFilters: true, columnDragMotion: 'live' }));
  await waitIdle(page, 300);
  if (await page.evaluate(() => matchMedia('(hover: none)').matches)) {
    await page.evaluate(() => window.__setColumns(window.__columns().map((c) => (c.key === 'qty' ? { ...c, width: 130 } : c))));
    await waitIdle(page, 200);
  }
  const grip = header(page, 'qty').locator('.ssg-header-grip');
  await header(page, 'qty').hover();
  await waitIdle(page, 100);
  const gb = await grip.boundingBox();
  const target = await header(page, 'category').boundingBox();
  await page.mouse.move(gb.x + 3, gb.y + 5);
  await page.mouse.down();
  await page.mouse.move(gb.x + 30, gb.y + 5, { steps: 5 });
  await page.mouse.move(target.x + target.width - 5, target.y + 10, { steps: 12 });
  await waitIdle(page, 300);
  const during = await page.evaluate(() => {
    const out = {};
    for (const key of ['price', 'category']) {
      const a = document.querySelector(`.ssg-center-pane .ssg-header-filter-row [data-ssg-header-filter-key="${key}"]`)?.getBoundingClientRect();
      const b = document.querySelector(`.ssg-center-pane .ssg-header-cell[data-ssg-col-key="${key}"]`)?.getBoundingClientRect();
      out[key] = a && b ? Math.round(a.left - b.left) : null;
    }
    return out;
  });
  check('live の列のドラッグ: 同じペインの中では退避した列の欄も見出しと揃う', during.price === 0 && during.category === 0, JSON.stringify(during));
  await page.mouse.up();
  await waitIdle(page, 700);
  const settled = await page.evaluate(() => {
    const headers = [...document.querySelectorAll('.ssg-center-pane .ssg-header-cell[data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key'));
    const filters = [...document.querySelectorAll('.ssg-center-pane .ssg-header-filter-row [data-ssg-header-filter-key]')]
      .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
      .map((e) => e.getAttribute('data-ssg-header-filter-key'));
    const shifted = filters.filter((key) => {
      const a = document.querySelector(`.ssg-center-pane .ssg-header-filter-row [data-ssg-header-filter-key="${key}"]`).getBoundingClientRect();
      const b = document.querySelector(`.ssg-center-pane .ssg-header-cell[data-ssg-col-key="${key}"]`).getBoundingClientRect();
      return Math.abs(a.left - b.left) > 1;
    });
    return { headers, filters, shifted, transforms: [...document.querySelectorAll('.ssg-header-filter-cell')].filter((e) => e.style.transform && e.style.transform !== 'none').length };
  });
  check('live の列のドラッグ: 離した後は欄の並びが見出しと同じで、ずれと transform が残らない', JSON.stringify(settled.headers) === JSON.stringify(settled.filters) && settled.headers.indexOf('qty') > settled.headers.indexOf('category') && settled.shifted.length === 0 && settled.transforms === 0, JSON.stringify(settled));
  // 固定列のペインへ運ぶ間は浮かぶ列(掴んだ列の写し)に欄の写しも入る(キーの属性は外す)。Esc でやめる。
  await header(page, 'price').hover();
  await waitIdle(page, 100);
  const grip2 = await header(page, 'price').locator('.ssg-header-grip').boundingBox();
  const idHeader = await header(page, 'id').boundingBox();
  await page.mouse.move(grip2.x + 3, grip2.y + 5);
  await page.mouse.down();
  await page.mouse.move(grip2.x + 30, grip2.y + 5, { steps: 5 });
  await page.mouse.move(idHeader.x + 20, idHeader.y + 10, { steps: 12 });
  await waitIdle(page, 300);
  const floating = await page.evaluate(() => {
    const float = document.querySelector('.ssg-col-drag-float');
    return {
      float: float !== null,
      filterCell: float?.querySelector('.ssg-header-filter-cell') != null,
      keyAttrs: float?.querySelectorAll('[data-ssg-header-filter-key]').length ?? null,
      sameKeyCells: document.querySelectorAll('[data-ssg-header-filter-key="price"]').length,
    };
  });
  check('live の列のドラッグ: 固定列のペインへ運ぶ間、浮かぶ列に欄の写し(キーの属性は外し、本物は 1 つ)', floating.float && floating.filterCell && floating.keyAttrs === 0 && floating.sameKeyCells === 1, JSON.stringify(floating));
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await waitIdle(page, 600);
  check('開発時のエラーや警告が出ない(列のドラッグ)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
}

// ── 強制カラー(B-4)──
if (SUPPORTS.emulateMedia) {
  const { page, close } = await open('basic', { query: 'n=230' });
  await page.emulateMedia({ forcedColors: 'active' });
  await page.evaluate(() => window.__setProps({ headerFilters: true }));
  await waitIdle(page, 300);
  await clickField(page, 'name');
  const forced = await page.evaluate(() => {
    const focused = getComputedStyle(document.querySelector('[data-ssg-header-filter-key="name"] input'));
    const idle = getComputedStyle(document.querySelector('[data-ssg-header-filter-key="price"] input'));
    return { focused: `${focused.outlineStyle} ${focused.outlineWidth}`, idle: `${idle.outlineStyle} ${idle.outlineWidth}` };
  });
  check('強制カラー: 欄に枠(フォーカスは 2px)', forced.idle.startsWith('solid') && forced.focused === 'solid 2px', JSON.stringify(forced));
  await page.screenshot({ path: `${OUT}header-filter-${tag}-forced.png` });
  await close();
} else {
  skip('強制カラー: 欄に枠(フォーカスは 2px)', 'メディアの模擬が無い');
}

// ── serverSide ──
{
  const { page, pageErrors, close } = await open('ssrm');
  await page.evaluate(() => window.__setProps({ headerFilters: true }));
  await waitIdle(page, 400);
  await page.evaluate(() => {
    window.__ssrm.calls.length = 0;
  });
  await clickField(page, 'name');
  await page.keyboard.type('item-00001');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__grid.getRowCounts().shown === 10 && !window.__grid.getRowCounts().loading, null, { timeout: 5000 }).catch(() => {});
  const ssrm = await page.evaluate(() => ({ counts: window.__grid.getRowCounts(), last: window.__ssrm.calls.at(-1)?.query.columnFilters ?? null, calls: window.__ssrm.calls.length }));
  check('serverSide: 欄の条件は getRows の query.columnFilters に同じ形で届き、10 行に', ssrm.counts.shown === 10 && JSON.stringify(ssrm.last) === JSON.stringify({ name: { kind: 'text', value: 'item-00001' } }), JSON.stringify(ssrm));
  check('開発時のエラーや警告が出ない(serverSide)', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, unexpectedPageErrors(pageErrors).slice(0, 4).join(' | '));
  await close();
}

summary();
await new Promise((resolve) => setTimeout(resolve, 10));
process.exit(0);