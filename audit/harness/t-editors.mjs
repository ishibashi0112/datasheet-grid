// 追加(1.11.0 / エディタの種類): 行ごとのエディタ(editorForRow)・時刻(time)・時刻の一覧(picker: 'list')・カレンダーの日付
//   (date の picker: 'calendar')・日時(datetime と timeInput)・複数選択(select の multiple。検索なし / あり)の実ブラウザでの確かめ
//   (`?s=basic&ed=1`。列の定義は shared.ts の withEditorColumns)。
//   - editorForRow: カテゴリ A = number・B = select・C = カレンダー・D = checkbox。セルの描き方と縦のスクロールの後
//     (Solid 版の行の使い回し)も行ごと。
//   - time: 「930」「3pm」・↑↓ は step(15)の刻み・読めない文字は知らせを出して続ける・Escape・元に戻す・空のセルの ↑。
//   - 時刻の一覧(step 30): 48 件・今の値のハイライトと読み上げ・↓ は一覧の下(後)・押して確定・刻みに無い時刻・画面の中。
//   - カレンダー: 開いたら出す(role="dialog")・↑ で翌日・次の月・日を押して確定・「12/5」は今年・Escape・今日・クリア・月の段。
//   - datetime: 「YYYY-MM-DD HH:mm」・日を押すと日付だけ変えて続ける・時刻の入力欄(打つ / ↑ / Enter)・時刻だけ打つと日付はセルのまま・
//     日付だけ打つと defaultTime・フォーカスが外れたら確定。
//   - 複数選択: チップと切れたときのツールチップ・Space で印・Home / End・Enter で候補の順に確定・押しても閉じない・別のセルを押すと確定・
//     Escape・チップの ×・コピー・貼り付け(「、」と「, 」)・元に戻す・グローバルフィルター・エクスポート。
//     検索あり: 打って絞る・↑↓ の後の Space は印・打ってすぐの Space は文字・Backspace で最後の値を外す。
//   - 別視点のレビューの修正: フィルハンドルの時刻(EA-1)・複数選択の文字の条件(EB-3)・日時のグローバルフィルター(EB-5)・
//     複数選択の検査の知らせの位置(EB-4)・編集の間に行の種類が替わったら取り消す(EB-7)。
//   - 英語(?lang=en)の区切りと案内・タッチ(CDP の模擬。Chromium だけ)はブラウザの入力欄・ページの例外なし。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/editors-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, cellText, events, clearEvents, pasteText, waitForViewRows, SUPPORTS, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const N = 300;
const TAG_LABEL = { ts: 'TypeScript', react: 'React', solid: 'Solid', go: 'Go', sql: 'SQL', design: 'デザイン' };
const CATS = ['A', 'B', 'C', 'D'];
const rowAt = (page, index) => page.evaluate((i) => window.__rows()[i], index);
const rowsChanges = async (page) => (await events(page, 'onRowsChange')).length;
const active = (page) => page.evaluate(() => window.__grid.getActiveCell());
const undoKey = 'Control+z';
const until = async (read, ok, timeout = 2500) => {
  const start = Date.now();
  let value = await read();
  while (!ok(value) && Date.now() - start < timeout) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    value = await read();
  }
  return value;
};

// 時刻・日時・カレンダーのエディタの様子。
const dtEditor = (page) =>
  page.evaluate(() => {
    const input = document.querySelector('input.ssg-cell-editor-input--date-time');
    const popover = document.querySelector('.ssg-date-editor-popover');
    const rect = (element) => {
      if (!element) return null;
      const r = element.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    const options = [...(popover?.querySelectorAll('[role="option"]') ?? [])];
    const highlighted = options.find((option) => option.getAttribute('aria-selected') === 'true') ?? null;
    const scroller = popover?.querySelector('[role="listbox"]') ?? null;
    const hr = rect(highlighted);
    const sr = rect(scroller);
    const timeInput = popover?.querySelector('.ssg-date-editor-time-input') ?? null;
    const alert = document.querySelector('.ssg-date-editor-notice, .ssg-cell-editor-error');
    return {
      open: input !== null,
      value: input?.value ?? null,
      focused: input !== null && document.activeElement === input,
      timeFocused: timeInput !== null && document.activeElement === timeInput,
      selected: input ? [input.selectionStart, input.selectionEnd] : null,
      role: input?.getAttribute('role') ?? null,
      haspopup: input?.getAttribute('aria-haspopup') ?? null,
      expanded: input?.getAttribute('aria-expanded') ?? null,
      controls: input?.getAttribute('aria-controls') ?? null,
      activedescendant: input?.getAttribute('aria-activedescendant') ?? null,
      invalid: input?.getAttribute('aria-invalid') ?? null,
      inputmode: input?.getAttribute('inputmode') ?? null,
      inputRect: rect(input),
      popover: popover
        ? {
            kind: popover.classList.contains('ssg-date-editor-popover--calendar') ? 'calendar' : 'times',
            id: popover.id || scroller?.id || null,
            role: popover.getAttribute('role'),
            visible: getComputedStyle(popover).visibility !== 'hidden',
            rect: rect(popover),
            title: popover.querySelector('.ssg-dp-nav-title')?.textContent ?? null,
            selectedDay: popover.querySelector('.ssg-dp-day--selected')?.getAttribute('aria-label') ?? null,
            pressed: popover.querySelector('.ssg-dp-day[aria-pressed="true"]')?.getAttribute('aria-label') ?? null,
            cells: popover.querySelectorAll('.ssg-dp-cell').length,
            timeInput: timeInput ? timeInput.value : null,
            setsize: options[0]?.getAttribute('aria-setsize') ?? null,
            highlighted: highlighted ? { id: highlighted.id, text: highlighted.textContent } : null,
            highlightedVisible: hr && sr ? hr.top >= sr.top - 0.5 && hr.bottom <= sr.bottom + 0.5 : null,
          }
        : null,
      alert: alert?.textContent ?? null,
      innerHeight: window.innerHeight,
    };
  });
// 複数選択のエディタの様子。
const msEditor = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('.ssg-cell-editor-input--multi');
    const input = box?.querySelector('input') ?? null;
    const combobox = input ?? box;
    const popover = document.querySelector('.ssg-select-editor-popover--multi');
    const options = [...(popover?.querySelectorAll('[role="option"]') ?? [])];
    const label = (option) => option.querySelector('.ssg-select-editor-option-label')?.textContent ?? '';
    const highlighted = options.find((option) => option.classList.contains('ssg-select-editor-option--highlighted')) ?? null;
    return {
      open: box !== null,
      focused: combobox !== null && document.activeElement === combobox,
      role: combobox?.getAttribute('role') ?? null,
      expanded: combobox?.getAttribute('aria-expanded') ?? null,
      activedescendant: combobox?.getAttribute('aria-activedescendant') ?? null,
      text: input?.value ?? null,
      chips: [...(box?.querySelectorAll('.ssg-multi-select-chip-label') ?? [])].map((element) => element.textContent),
      labels: options.map(label),
      checked: options.filter((option) => option.getAttribute('aria-selected') === 'true').map(label),
      highlighted: highlighted ? { id: highlighted.id, label: label(highlighted) } : null,
      setsize: options[0]?.getAttribute('aria-setsize') ?? null,
      hint: popover?.querySelector('.ssg-multi-select-hint')?.textContent ?? null,
      popoverOpen: popover !== null,
    };
  });
const chipsOf = (page, rowIndex, key) =>
  page.evaluate(
    ({ rowIndex, key }) => {
      const element = document.querySelector(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`);
      const chips = element?.querySelector('.ssg-multi-select-chips');
      return {
        labels: [...(element?.querySelectorAll('.ssg-multi-select-chip-label') ?? [])].map((chip) => chip.textContent),
        overflow: chips?.getAttribute('data-ssg-tooltip-overflow') ?? null,
        clipped: chips ? chips.scrollWidth > chips.clientWidth + 1 : null,
      };
    },
    { rowIndex, key },
  );
const clickInPopover = async (page, selector, text) => {
  const point = await page.evaluate(
    ({ selector, text }) => {
      const element = [...document.querySelectorAll(selector)].find((candidate) => text === undefined || candidate.textContent === text || candidate.getAttribute('aria-label') === text);
      if (!element) return null;
      element.scrollIntoView({ block: 'nearest' });
      const r = element.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    { selector, text },
  );
  if (point) await page.mouse.click(point.x, point.y);
  return point !== null;
};
// Ctrl+C でコピーしてクリップボードを読む(Chromium は権限、ほかは wd.mjs の代役)。
const copyCell = async (page) => {
  await page.keyboard.press('Control+c');
  await waitIdle(page, 120);
  return page.evaluate(() => navigator.clipboard.readText());
};
const todayKey = (page) =>
  page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

const { page, close, pageErrors } = await open('basic', { query: `ed=1&n=${N}`, viewport: { width: 1700, height: 900 } });
await waitIdle(page, 400);
await clearEvents(page);
const year = Number((await todayKey(page)).slice(0, 4));

// ── 行ごとのエディタ(editorForRow) ──
{
  const kinds = await page.evaluate(() =>
    [0, 1, 2, 3].map((i) => {
      const element = document.querySelector(`.ssg-body-row[data-row-index="${i}"] .ssg-body-cell[data-ssg-col-key="val"]`);
      const box = element?.querySelector('.ssg-cell-checkbox');
      return { text: element?.textContent?.trim() ?? null, checkbox: box ? box.getAttribute('aria-checked') : null };
    }),
  );
  check(
    'editorForRow: 同じ列でカテゴリ D の行だけチェックボックスで描く(A は数、B は文字、C は日付)',
    kinds[0].checkbox === null && kinds[0].text === '0' && kinds[1].checkbox === null && kinds[2].checkbox === null && kinds[3].checkbox === 'true',
    kinds,
  );
  await cell(page, 0, 'val').click();
  await page.keyboard.type('42');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  const a = await rowAt(page, 0);
  check('editorForRow: A の行は number のエディタ(「42」を数の 42 で書く)', a.val === 42 && (await rowsChanges(page)) === 1, { val: a.val, type: typeof a.val });

  await cell(page, 1, 'val').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 200);
  const select = await page.evaluate(() => {
    const options = [...document.querySelectorAll('.ssg-select-editor-popover [role="option"]')];
    return {
      labels: options.map((option) => option.textContent.trim()),
      highlighted: options.find((option) => option.classList.contains('ssg-select-editor-option--highlighted'))?.textContent.trim() ?? null,
      calendar: document.querySelector('.ssg-date-editor-popover') !== null,
    };
  });
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  const b = await rowAt(page, 1);
  check(
    'editorForRow: B の行は select の一覧(エックス / ワイ。今の値 y をハイライト)、↑ と Enter で x',
    select.labels.join('/') === 'エックス/ワイ' && select.highlighted === 'ワイ' && !select.calendar && b.val === 'x',
    { select, val: b.val },
  );

  await cell(page, 2, 'val').click();
  await page.keyboard.press('F2');
  const c = await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  check('editorForRow: C の行はカレンダーの日付(開いたらカレンダー)', c.open && c.popover?.kind === 'calendar' && c.popover.selectedDay === (await rowAt(page, 2)).val, { open: c.open, popover: c.popover && { kind: c.popover.kind, selectedDay: c.popover.selectedDay } });
  await page.keyboard.press('Escape');
  await waitIdle(page, 120);

  await cell(page, 3, 'val').click();
  await page.keyboard.press(' ');
  await waitIdle(page, 150);
  const d = await rowAt(page, 3);
  check('editorForRow: D の行は Space で印を切り替える(true → false)', d.val === false && (await cell(page, 3, 'val').locator('.ssg-cell-checkbox').getAttribute('aria-checked')) === 'false', d.val);

  // 縦に遠くへ動かして戻る(Solid 版は行の要素を使い回す)。描いている行のチェックボックスはカテゴリ D の行だけ。
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollTop = 3000));
  await waitIdle(page, 250);
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollTop = 1200));
  await waitIdle(page, 250);
  const reused = await page.evaluate((cats) => {
    const rows = window.__rows();
    const out = [];
    document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-index]').forEach((element) => {
      const index = Number(element.getAttribute('data-row-index'));
      const valCell = element.querySelector('.ssg-body-cell[data-ssg-col-key="val"]');
      const tagCell = element.querySelector('.ssg-body-cell[data-ssg-col-key="tags"]');
      if (!valCell || !tagCell) return;
      const row = rows[index];
      out.push({
        index,
        checkboxOk: (valCell.querySelector('.ssg-cell-checkbox') !== null) === (cats[index % 4] === 'D'),
        chips: [...tagCell.querySelectorAll('.ssg-multi-select-chip-label')].map((chip) => chip.textContent).join('、'),
        want: row.tags.length,
        count: tagCell.querySelectorAll('.ssg-multi-select-chip').length,
      });
    });
    return out;
  }, CATS);
  check(
    '縦のスクロールの後も、行ごとのエディタの描き方とチップの数が行の値どおり',
    reused.length > 5 && reused.every((entry) => entry.checkboxOk && entry.count === entry.want),
    reused.filter((entry) => !entry.checkboxOk || entry.count !== entry.want).slice(0, 4),
  );
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollTop = 0));
  await waitIdle(page, 250);
}

// ── 時刻(time。step 15) ──
{
  await clearEvents(page);
  await cell(page, 1, 'start').click();
  await page.keyboard.type('930');
  await waitIdle(page, 120);
  const typed = await dtEditor(page);
  check(
    '時刻: 打ち始めで文字の入力欄(inputmode="numeric")、一覧もカレンダーも出さない',
    typed.open && typed.value === '930' && typed.focused && typed.inputmode === 'numeric' && typed.popover === null && typed.role === null,
    typed,
  );
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '時刻: 「930」を Enter で 09:30 に(セルも 09:30、アクティブセルは下へ、onRowsChange 1 回)',
    (await rowAt(page, 1)).start === '09:30' && (await cellText(page, 1, 'start')) === '09:30' && (await active(page))?.row === 2 && (await rowsChanges(page)) === 1,
    { start: (await rowAt(page, 1)).start, text: await cellText(page, 1, 'start'), active: await active(page) },
  );
  await page.keyboard.type('3pm');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check('時刻: 「3pm」は 15:00', (await rowAt(page, 2)).start === '15:00', (await rowAt(page, 2)).start);

  await cell(page, 3, 'start').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 120);
  const f2 = await dtEditor(page);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  const up2 = (await dtEditor(page)).value;
  await page.keyboard.press('ArrowDown');
  const down1 = (await dtEditor(page)).value;
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '時刻: F2 で今の値(11:45)を全部選んで開き、↑ 2 回で 12:15、↓ で 12:00、Enter で書く',
    f2.value === '11:45' && f2.selected?.[0] === 0 && f2.selected?.[1] === 5 && up2 === '12:15' && down1 === '12:00' && (await rowAt(page, 3)).start === '12:00',
    { f2: f2.value, selected: f2.selected, up2, down1, start: (await rowAt(page, 3)).start },
  );
  await page.keyboard.press(undoKey);
  await waitIdle(page, 150);
  check('時刻: 元に戻すで 11:45 へ', (await rowAt(page, 3)).start === '11:45', (await rowAt(page, 3)).start);

  await clearEvents(page);
  await cell(page, 4, 'start').click();
  await page.keyboard.type('abc');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  const invalid = await dtEditor(page);
  check(
    '時刻: 読めない文字の Enter は知らせを出して編集を続ける(aria-invalid、書かない)',
    invalid.open && invalid.value === 'abc' && invalid.invalid === 'true' && (invalid.alert ?? '').includes('時刻') && (await rowsChanges(page)) === 0,
    { open: invalid.open, value: invalid.value, invalid: invalid.invalid, alert: invalid.alert },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 120);
  check('時刻: Escape で閉じて値はそのまま(12:00)', !(await dtEditor(page)).open && (await rowAt(page, 4)).start === '12:00' && (await rowsChanges(page)) === 0, (await rowAt(page, 4)).start);

  await cell(page, 0, 'start').click();
  await page.keyboard.press('F2');
  await page.keyboard.press('ArrowUp');
  const empty = (await dtEditor(page)).value;
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  check('時刻: 空のセルの ↑ は今の時刻を 15 分の刻みへそろえた時刻(Escape で書かない)', /^\d\d:(00|15|30|45)$/.test(empty ?? '') && (await rowAt(page, 0)).start === null, empty);
}

// ── 時刻の一覧(picker: 'list'、step 30) ──
{
  await clearEvents(page);
  await cell(page, 1, 'slot').click();
  await page.keyboard.press('F2');
  await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await waitIdle(page, 300);
  const list = await dtEditor(page);
  check(
    '時刻の一覧: 30 分ごとの 48 件、今の値(10:30)をハイライトして見せる',
    list.popover?.kind === 'times' && list.popover.setsize === '48' && list.popover.highlighted?.text === '10:30' && list.popover.highlightedVisible === true,
    list.popover,
  );
  check('時刻の一覧: 入力欄のすぐ下に出す', list.popover && list.popover.rect.top >= list.inputRect.bottom - 1 && list.popover.rect.top <= list.inputRect.bottom + 4, { popover: list.popover?.rect, input: list.inputRect });
  check(
    '時刻の一覧: 入力欄は combobox(aria-haspopup="listbox"・aria-expanded・aria-controls が一覧・aria-activedescendant がハイライト)',
    list.role === 'combobox' && list.haspopup === 'listbox' && list.expanded === 'true' && list.controls === list.popover?.id && list.activedescendant === list.popover?.highlighted?.id,
    { role: list.role, haspopup: list.haspopup, expanded: list.expanded, controls: list.controls, id: list.popover?.id, activedescendant: list.activedescendant },
  );
  await page.keyboard.press('ArrowDown');
  await waitIdle(page, 80);
  const down = await dtEditor(page);
  check('時刻の一覧: ↓ は一覧の下(11:00 = 後)へ', down.value === '11:00' && down.popover?.highlighted?.text === '11:00', { value: down.value, highlighted: down.popover?.highlighted });
  const clicked = await clickInPopover(page, '.ssg-date-editor-popover [role="option"]', '12:30');
  await waitIdle(page, 150);
  check('時刻の一覧: 時刻を押すと確定して閉じる(12:30)', clicked && !(await dtEditor(page)).open && (await rowAt(page, 1)).slot === '12:30' && (await rowsChanges(page)) === 1, { clicked, slot: (await rowAt(page, 1)).slot });

  await cell(page, 2, 'slot').click();
  await page.keyboard.type('1015');
  await waitIdle(page, 120);
  const offGrid = await dtEditor(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '時刻の一覧: 刻みに無い時刻(1015)はハイライトなしで、Enter で 10:15',
    offGrid.popover?.highlighted === null && offGrid.activedescendant === null && (await rowAt(page, 2)).slot === '10:15',
    { highlighted: offGrid.popover?.highlighted, slot: (await rowAt(page, 2)).slot },
  );
}

// ── カレンダーの日付(date の picker: 'calendar') ──
{
  await clearEvents(page);
  await cell(page, 1, 'date').click();
  await page.keyboard.press('F2');
  await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await waitIdle(page, 300); // 現れるときの動き(translate)が終わってから位置を測る
  const cal = await dtEditor(page);
  check(
    'カレンダー: F2 で開き、role="dialog" のカレンダーに今の月(2026年 1月)と今の日(2026-01-08)の印、フォーカスは入力欄',
    cal.popover?.kind === 'calendar' && cal.popover.role === 'dialog' && cal.haspopup === 'dialog' && cal.popover.title === '2026年 1月' && cal.popover.selectedDay === '2026-01-08' && cal.popover.pressed === '2026-01-08' && cal.focused,
    { popover: cal.popover && { role: cal.popover.role, title: cal.popover.title, selectedDay: cal.popover.selectedDay, pressed: cal.popover.pressed }, haspopup: cal.haspopup, focused: cal.focused },
  );
  check('カレンダー: 入力欄のすぐ下に出し、画面の中に収める', cal.popover && cal.popover.rect.top >= cal.inputRect.bottom - 1 && cal.popover.rect.top <= cal.inputRect.bottom + 4 && cal.popover.rect.bottom <= cal.innerHeight, { popover: cal.popover?.rect, input: cal.inputRect });
  await page.keyboard.press('ArrowUp');
  await waitIdle(page, 80);
  const next = await dtEditor(page);
  check('カレンダー: ↑ で翌日(入力欄とカレンダーの印が 2026-01-09)', next.value === '2026-01-09' && next.popover?.selectedDay === '2026-01-09', { value: next.value, selectedDay: next.popover?.selectedDay });
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-nav-btn', '次へ');
  await waitIdle(page, 100);
  const feb = await dtEditor(page);
  check('カレンダー: 次の月のボタンで 2026年 2月(フォーカスは入力欄のまま)', feb.popover?.title === '2026年 2月' && feb.focused, { title: feb.popover?.title, focused: feb.focused });
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-day', '2026-02-14');
  await waitIdle(page, 150);
  check('カレンダー: 日を押すと確定して閉じる(2026-02-14、onRowsChange 1 回)', !(await dtEditor(page)).open && (await rowAt(page, 1)).date === '2026-02-14' && (await rowsChanges(page)) === 1, (await rowAt(page, 1)).date);

  await cell(page, 2, 'date').click();
  await page.keyboard.type('12/5');
  const typed = await until(() => dtEditor(page), (value) => value.popover?.visible === true && value.popover.selectedDay !== null);
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    `カレンダー: 「12/5」と打つとカレンダーが ${year}年 12月 へ動き、Enter で ${year}-12-05`,
    typed.popover?.title === `${year}年 12月` && typed.popover.selectedDay === `${year}-12-05` && (await rowAt(page, 2)).date === `${year}-12-05`,
    { title: typed.popover?.title, selectedDay: typed.popover?.selectedDay, date: (await rowAt(page, 2)).date },
  );

  await clearEvents(page);
  await cell(page, 3, 'date').click();
  await page.keyboard.press('F2');
  await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  await waitIdle(page, 120);
  check('カレンダー: Escape で閉じて書かない', !(await dtEditor(page)).open && (await rowAt(page, 3)).date === '2026-01-22' && (await rowsChanges(page)) === 0, (await rowAt(page, 3)).date);

  await cell(page, 4, 'date').click();
  await page.keyboard.press('F2');
  await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-foot-btn', '今日');
  await waitIdle(page, 150);
  const today = await todayKey(page);
  check('カレンダー: 「今日」で今日の日付を書く', (await rowAt(page, 4)).date === today, { date: (await rowAt(page, 4)).date, today });
  await cell(page, 5, 'date').click();
  await page.keyboard.press('F2');
  await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-foot-btn', 'クリア');
  await waitIdle(page, 150);
  const cleared = (await rowAt(page, 5)).date;
  check('カレンダー: 「クリア」で空にする', cleared === null || cleared === '', cleared);

  await cell(page, 6, 'date').click();
  await page.keyboard.press('F2');
  await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-nav-title');
  await waitIdle(page, 100);
  const months = await dtEditor(page);
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-cell', '3月');
  await waitIdle(page, 100);
  const march = await dtEditor(page);
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  check('カレンダー: 見出しを押すと月の段(12 か月)、月を押すとその月の日', months.popover?.cells === 12 && months.popover.title === '2026年' && march.popover?.title === '2026年 3月' && march.focused, { months: months.popover && { cells: months.popover.cells, title: months.popover.title }, march: march.popover?.title });
}

// ── 日時(datetime。予定 = timeInput、記録 = なし) ──
{
  await clearEvents(page);
  check('日時: セルは「YYYY-MM-DD HH:mm」', (await cellText(page, 1, 'at')) === '2026-12-02 09:30', await cellText(page, 1, 'at'));
  await cell(page, 1, 'at').click();
  await page.keyboard.press('F2');
  const opened = await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  check(
    '日時: F2 で「2026-12-02 09:30」とカレンダー、下に時刻の入力欄(09:30)',
    opened.value === '2026-12-02 09:30' && opened.popover?.kind === 'calendar' && opened.popover.selectedDay === '2026-12-02' && opened.popover.timeInput === '09:30',
    { value: opened.value, popover: opened.popover && { kind: opened.popover.kind, selectedDay: opened.popover.selectedDay, timeInput: opened.popover.timeInput } },
  );
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-dp-day', '2026-12-10');
  await waitIdle(page, 120);
  const day = await dtEditor(page);
  check('日時: 日を押すと日付だけ変えて編集を続ける(2026-12-10 09:30)', day.open && day.value === '2026-12-10 09:30' && day.focused && (await rowsChanges(page)) === 0, { open: day.open, value: day.value, focused: day.focused });
  await clickInPopover(page, '.ssg-date-editor-popover .ssg-date-editor-time-input');
  await waitIdle(page, 80);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('1415');
  await waitIdle(page, 80);
  const timeTyped = await dtEditor(page);
  await page.keyboard.press('ArrowUp');
  await waitIdle(page, 80);
  const timeUp = await dtEditor(page);
  check(
    '日時: 時刻の入力欄に「1415」と打つとセルの入力欄も 14:15、↑ で 15 分後(14:30)',
    timeTyped.open && timeTyped.timeFocused && timeTyped.value === '2026-12-10 14:15' && timeUp.value === '2026-12-10 14:30' && timeUp.popover?.timeInput === '14:30',
    { focused: timeTyped.timeFocused, value: timeTyped.value, up: timeUp.value, timeInput: timeUp.popover?.timeInput },
  );
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '日時: 時刻の入力欄の Enter で日付と時刻を書く(2026-12-10T14:30、セルは「2026-12-10 14:30」)',
    !(await dtEditor(page)).open && (await rowAt(page, 1)).at === '2026-12-10T14:30' && (await cellText(page, 1, 'at')) === '2026-12-10 14:30' && (await rowsChanges(page)) === 1,
    { at: (await rowAt(page, 1)).at, text: await cellText(page, 1, 'at') },
  );

  await cell(page, 1, 'at2').click();
  await page.keyboard.press('F2');
  const plain = await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await page.keyboard.type('12/5 930');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    `日時(timeInput なし): 時刻の入力欄は無く、「12/5 930」で ${year}-12-05T09:30`,
    plain.popover?.kind === 'calendar' && plain.popover.timeInput === null && (await rowAt(page, 1)).at2 === `${year}-12-05T09:30`,
    { timeInput: plain.popover?.timeInput, at2: (await rowAt(page, 1)).at2 },
  );
  await cell(page, 3, 'at2').click();
  await page.keyboard.type('15:45');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check('日時: 時刻だけ打つと日付はセルのまま(2026-11-04T15:45)', (await rowAt(page, 3)).at2 === '2026-11-04T15:45', (await rowAt(page, 3)).at2);
  await cell(page, 0, 'at').click();
  await page.keyboard.type('12/24');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(`日時: 空のセルに日付だけ打つと defaultTime(${year}-12-24T09:00)`, (await rowAt(page, 0)).at === `${year}-12-24T09:00`, (await rowAt(page, 0)).at);
  await cell(page, 4, 'at').click();
  await page.keyboard.type('1/2 8:00');
  await waitIdle(page, 80);
  await cell(page, 4, 'name').click();
  await waitIdle(page, 200);
  check(`日時: 打って別のセルを押すと確定(${year}-01-02T08:00、押したセルがアクティブ)`, (await rowAt(page, 4)).at === `${year}-01-02T08:00` && (await active(page))?.col === 1, { at: (await rowAt(page, 4)).at, active: await active(page) });
}

// ── 複数選択(タグ = 検索なし) ──
{
  await clearEvents(page);
  const chips1 = await chipsOf(page, 1, 'tags');
  check(
    '複数選択: セルは選んだ名前のチップ(候補の順)、切れるときの全部の名前は「、」でつなぐ',
    chips1.labels.join('/') === 'TypeScript/Solid/デザイン' && chips1.overflow === 'TypeScript、Solid、デザイン',
    chips1,
  );
  if (chips1.clipped) {
    await cell(page, 1, 'tags').hover();
    const tip = await until(() => page.evaluate(() => document.querySelector('.ssg-tooltip.ssg-tooltip--visible')?.textContent ?? null), (value) => value !== null, 1500);
    check('複数選択: チップが切れたセルにポインタを乗せると全部の名前のツールチップ', tip === 'TypeScript、Solid、デザイン', tip);
    await page.mouse.move(5, 600);
    await waitIdle(page, 100);
  } else {
    skip('複数選択: チップが切れたセルのツールチップ', 'チップが切れていない(フォントの幅の違い)');
  }

  await cell(page, 2, 'tags').click();
  await page.keyboard.press('F2');
  const ms = await until(() => msEditor(page), (value) => value.popoverOpen);
  check(
    '複数選択: F2 で開き、箱が combobox(フォーカスあり)、一覧は 6 件で今の値(React / Go)に印、下に操作の案内',
    ms.open && ms.focused && ms.role === 'combobox' && ms.expanded === 'true' && ms.setsize === '6' && ms.checked.join('/') === 'React/Go' && ms.chips.join('/') === 'React/Go' && (ms.hint ?? '').includes('Space'),
    ms,
  );
  await page.keyboard.press('Home');
  await page.keyboard.press(' ');
  await page.keyboard.press('End');
  await page.keyboard.press(' ');
  await waitIdle(page, 80);
  const toggled = await msEditor(page);
  check(
    '複数選択: Home → Space で TypeScript、End → Space でデザインに印(閉じない)',
    toggled.popoverOpen && toggled.checked.join('/') === 'TypeScript/React/Go/デザイン' && toggled.highlighted?.label === 'デザイン' && toggled.activedescendant === toggled.highlighted?.id,
    toggled,
  );
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '複数選択: Enter で候補の順に書く(ts / react / go / design、onRowsChange 1 回、アクティブセルは下へ)',
    JSON.stringify((await rowAt(page, 2)).tags) === JSON.stringify(['ts', 'react', 'go', 'design']) && (await rowsChanges(page)) === 1 && (await active(page))?.row === 3 && !(await msEditor(page)).open,
    { tags: (await rowAt(page, 2)).tags, onRowsChange: await rowsChanges(page), active: await active(page) },
  );
  await page.keyboard.press(undoKey);
  await waitIdle(page, 150);
  check('複数選択: 元に戻すで react / go へ', JSON.stringify((await rowAt(page, 2)).tags) === JSON.stringify(['react', 'go']), (await rowAt(page, 2)).tags);

  await clearEvents(page);
  await cell(page, 3, 'tags').click();
  await page.keyboard.press('F2');
  await until(() => msEditor(page), (value) => value.popoverOpen);
  await clickInPopover(page, '.ssg-select-editor-popover--multi [role="option"]', 'SQL');
  await waitIdle(page, 80);
  await clickInPopover(page, '.ssg-select-editor-popover--multi [role="option"]', 'TypeScript');
  await waitIdle(page, 80);
  const clickedState = await msEditor(page);
  check(
    '複数選択: 候補を押すと印が切り替わるだけ(閉じない・書かない)',
    clickedState.popoverOpen && clickedState.focused && clickedState.checked.join('/') === 'React/Solid/Go/SQL/デザイン' && (await rowsChanges(page)) === 0,
    clickedState,
  );
  await cell(page, 0, 'name').click();
  await waitIdle(page, 200);
  check(
    '複数選択: 別のセルを押すと確定(押したセルがアクティブ)',
    JSON.stringify((await rowAt(page, 3)).tags) === JSON.stringify(['react', 'solid', 'go', 'sql', 'design']) && (await active(page))?.row === 0 && !(await msEditor(page)).open,
    { tags: (await rowAt(page, 3)).tags, active: await active(page) },
  );

  await clearEvents(page);
  await cell(page, 8, 'tags').click();
  await page.keyboard.press('F2');
  await until(() => msEditor(page), (value) => value.popoverOpen);
  await page.keyboard.press('Home');
  await page.keyboard.press(' ');
  await page.keyboard.press('Escape');
  await waitIdle(page, 120);
  check('複数選択: Escape で取り消す(go / design のまま、書かない)', JSON.stringify((await rowAt(page, 8)).tags) === JSON.stringify(['go', 'design']) && (await rowsChanges(page)) === 0 && !(await msEditor(page)).open, (await rowAt(page, 8)).tags);

  await cell(page, 4, 'tags').click();
  await page.keyboard.press('F2');
  await until(() => msEditor(page), (value) => value.popoverOpen);
  const removed = await page.evaluate(() => {
    const button = document.querySelector('.ssg-cell-editor-input--multi .ssg-multi-select-chip-remove[aria-label="Solid"]');
    if (!button) return null;
    const r = button.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (removed) await page.mouse.click(removed.x, removed.y);
  await waitIdle(page, 80);
  const afterRemove = await msEditor(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '複数選択: エディタのチップの × で外し(フォーカスは箱のまま)、Enter で sql だけ',
    removed !== null && afterRemove.chips.join('/') === 'SQL' && afterRemove.focused && JSON.stringify((await rowAt(page, 4)).tags) === JSON.stringify(['sql']),
    { removed, chips: afterRemove.chips, focused: afterRemove.focused, tags: (await rowAt(page, 4)).tags },
  );

  await cell(page, 1, 'tags').click();
  await waitIdle(page, 80);
  const copied = await copyCell(page);
  check("複数選択: コピーは「、」でつないだ文字(clipboard: 'label' の列は名前)", copied === 'TypeScript、Solid、デザイン', copied);
  await clearEvents(page);
  await cell(page, 7, 'tags').click();
  await pasteText(page, 'Go、SQL');
  await waitIdle(page, 150);
  const pasted = (await rowAt(page, 7)).tags;
  await cell(page, 9, 'tags').click();
  await pasteText(page, 'react, solid');
  await waitIdle(page, 150);
  const pastedEn = (await rowAt(page, 9)).tags;
  check(
    '複数選択: 貼り付けは区切り(「、」「,」)で分けて名前 / 値を読む(大文字小文字を区別しない)',
    JSON.stringify(pasted) === JSON.stringify(['go', 'sql']) && JSON.stringify(pastedEn) === JSON.stringify(['react', 'solid']) && (await chipsOf(page, 7, 'tags')).labels.join('/') === 'Go/SQL',
    { pasted, pastedEn },
  );

  const exported = await page.evaluate(() => {
    const data = window.__grid.getExportData({ scope: 'view' });
    const index = data.columns.findIndex((column) => column.key === 'tags');
    return { text: data.rows[1]?.[index]?.text ?? null, value: data.rows[1]?.[index]?.value ?? null };
  });
  check("複数選択: エクスポートの文字は「、」でつなぎ(clipboard: 'label' は名前)、値は配列", exported.text === 'TypeScript、Solid、デザイン' && Array.isArray(exported.value), exported);

  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: 'デザイン' } }));
  const want = await page.evaluate(() => window.__rows().filter((row) => row.tags.includes('design')).length);
  await waitForViewRows(page, want);
  const viewCount = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
  check('複数選択: グローバルフィルターは名前で当たる(デザインを含む行だけ)', viewCount === want && want > 0 && want < N, { viewCount, want });
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }));
  await waitForViewRows(page, N);
}

// ── 複数選択(担当 = 検索あり) ──
{
  await clearEvents(page);
  await cell(page, 1, 'members').click();
  await page.keyboard.type('M-01');
  const searched = await until(() => msEditor(page), (value) => value.popoverOpen && value.labels.length === 10);
  check(
    '複数選択(検索あり): 打ち始めでチップの後ろの入力欄になり、補足(M-010〜M-019)で 10 件に絞る',
    searched.open && searched.focused && searched.role === 'combobox' && searched.text === 'M-01' && searched.chips.join('/') === '鈴木 1/中村 1' && searched.labels.length === 10 && searched.highlighted?.label === '鈴木 2',
    searched,
  );
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press(' ');
  await waitIdle(page, 80);
  const navigated = await msEditor(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '複数選択(検索あり): ↓ の後の Space は印(高橋 2)、Enter で候補の順に書く(m1 / m7 / m10)',
    navigated.checked.includes('高橋 2') && navigated.text === 'M-01' && JSON.stringify((await rowAt(page, 1)).members) === JSON.stringify(['m1', 'm7', 'm10']),
    { checked: navigated.checked, text: navigated.text, members: (await rowAt(page, 1)).members },
  );
  await cell(page, 2, 'members').click();
  await page.keyboard.type('M-0');
  await page.keyboard.press(' ');
  await waitIdle(page, 80);
  const spaced = await msEditor(page);
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  check('複数選択(検索あり): 打ってすぐの Space は文字(「M-0 」。印は変えない)', spaced.text === 'M-0 ' && spaced.chips.join('/') === '高橋 1/山本 2', { text: spaced.text, chips: spaced.chips });
  await cell(page, 2, 'members').click();
  await waitIdle(page, 80);
  const copiedMembers = await copyCell(page);
  check('複数選択(検索あり): コピーは値を「、」でつなぐ(m2、m14)', copiedMembers === 'm2、m14', copiedMembers);
  await cell(page, 4, 'members').click();
  await page.keyboard.press('F2');
  await until(() => msEditor(page), (value) => value.popoverOpen);
  await page.keyboard.press('Backspace');
  await waitIdle(page, 80);
  const back = await msEditor(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check(
    '複数選択(検索あり): 打った文字が無いときの Backspace で最後の値を外す(m4 だけ)',
    back.chips.join('/') === '伊藤 1' && JSON.stringify((await rowAt(page, 4)).members) === JSON.stringify(['m4']),
    { chips: back.chips, members: (await rowAt(page, 4)).members },
  );
}

// ── 別視点のレビューの修正(EA / EB) ──
{
  // EA-1: フィルハンドルで時刻を引くと時刻として続く(13:15 / 14:30 → 15:45 / 17:00。'14:60' にしない)。
  await page.evaluate(() => window.__setProps({ fillHandle: true }));
  await waitIdle(page, 200);
  const startCol = await page.evaluate(() => window.__grid.getColIndex('start'));
  await page.evaluate(() => {
    document.querySelector('.ssg-scroll-container').scrollTop = 0;
  });
  await waitIdle(page, 150);
  await page.evaluate((col) => window.__grid.selectRange({ start: { row: 5, col }, end: { row: 6, col } }), startCol);
  await waitIdle(page, 150);
  const handle = await page.evaluate(() => {
    const element = document.querySelector('.ssg-fill-handle');
    if (!element) return null;
    const r = element.getBoundingClientRect();
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const candidates = [[cx, cy], [cx - 3, cy - 3], [cx - 3, cy], [cx, cy - 3], [cx - 6, cy - 6]];
    return candidates.find(([x, y]) => document.elementFromPoint(x, y) === element) ?? null;
  });
  let filled = null;
  if (handle) {
    await clearEvents(page);
    await page.mouse.move(handle[0], handle[1]);
    await page.mouse.down();
    const to = await cell(page, 8, 'start').boundingBox();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
    await waitIdle(page, 80);
    await page.mouse.up();
    await waitIdle(page, 200);
    filled = [(await rowAt(page, 7)).start, (await rowAt(page, 8)).start];
  }
  check('レビュー EA-1: フィルハンドルで時刻を引くと時刻として続く(15:45 / 17:00)', JSON.stringify(filled) === JSON.stringify(['15:45', '17:00']), { handle: handle !== null, filled });
  if (filled) {
    await page.keyboard.press(undoKey);
    await waitIdle(page, 150);
  }
  await page.evaluate(() => window.__setProps({ fillHandle: false }));
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  // EB-3: 複数選択の列の文字の条件(含む)は、値ごとの名前で比べる(TypeScript を選んだ行)。
  await page.evaluate(() =>
    window.__grid.applyState({
      filters: { columnFilters: { tags: { kind: 'textSet', condition: { mode: 'contains', value: 'TypeScript' }, set: null } } },
    }),
  );
  const wantTs = await page.evaluate(() => window.__rows().filter((row) => row.tags.includes('ts')).length);
  await waitForViewRows(page, wantTs);
  const viewTs = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
  check('レビュー EB-3: 複数選択の列の「TypeScript を含む」は TypeScript を選んだ行', viewTs === wantTs && wantTs > 0 && wantTs < N, { viewTs, wantTs });
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
  await waitForViewRows(page, N);

  // EB-5: グローバルフィルターは日時の画面の文字(空白)でも当たる。
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '2026-12-02 09:30' } }));
  const wantAt = await page.evaluate(() => window.__rows().filter((row) => row.at === '2026-12-02T09:30').length);
  await waitForViewRows(page, wantAt);
  const viewAt = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
  check('レビュー EB-5: グローバルフィルターは日時の画面の文字(2026-12-02 09:30)でも当たる', viewAt === wantAt && wantAt > 0, { viewAt, wantAt });
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }));
  await waitForViewRows(page, N);

  // EB-4: 複数選択の検査で拒まれた知らせは一覧の下に見える(セルの下の吹き出しは出さない)。
  await page.evaluate(() =>
    window.__setColumns(
      window.__columns().map((column) =>
        column.key === 'tags'
          ? { ...column, validationMode: 'reject', validate: ({ value }) => (Array.isArray(value) && value.length <= 1) || '1 つまでにしてください' }
          : column,
      ),
    ),
  );
  await waitIdle(page, 150);
  const oneTag = await page.evaluate(() => window.__rows().findIndex((row, index) => index > 10 && index < 18 && row.tags.length === 1));
  let notice = null;
  if (oneTag >= 0) {
    await cell(page, oneTag, 'tags').click();
    await page.keyboard.press('F2');
    await until(() => msEditor(page), (value) => value.popoverOpen);
    await page.keyboard.press('Home');
    const firstChecked = await page.evaluate(() => document.querySelector('.ssg-select-editor-popover--multi .ssg-select-editor-option')?.getAttribute('aria-selected'));
    if (firstChecked === 'true') await page.keyboard.press('ArrowDown');
    await page.keyboard.press(' ');
    await page.keyboard.press('Enter');
    await waitIdle(page, 300);
    notice = await page.evaluate(() => {
      const element = document.querySelector('.ssg-select-editor-popover--multi .ssg-multi-select-hint--error');
      if (!element) return { found: false, bubble: document.querySelector('.ssg-cell-editor-error') !== null };
      const r = element.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { found: true, text: element.textContent, visible: hit === element || element.contains(hit), bubble: document.querySelector('.ssg-cell-editor-error') !== null };
    });
    await page.keyboard.press('Escape');
    await waitIdle(page, 150);
  }
  check(
    'レビュー EB-4: 複数選択の検査で拒まれた知らせは一覧の下に見え、セルの下の吹き出しは出さない',
    notice?.found === true && notice.visible && notice.text === '1 つまでにしてください' && !notice.bubble && (await rowAt(page, oneTag)).tags.length === 1,
    { oneTag, notice },
  );
  await page.evaluate(() =>
    window.__setColumns(window.__columns().map((column) => (column.key === 'tags' ? { ...column, validationMode: undefined, validate: undefined } : column))),
  );
  await waitIdle(page, 150);

  // EB-7: 編集の間に外から行の種類が変わったら(A = number → D = checkbox)、編集を取り消す(値を変えない)。
  const rowA = 12;
  const beforeVal = (await rowAt(page, rowA)).val;
  await cell(page, rowA, 'val').click();
  await page.keyboard.type('42');
  await waitIdle(page, 100);
  const opened = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input') !== null);
  await page.evaluate((index) => window.__setRows(window.__rows().map((row, i) => (i === index ? { ...row, category: 'D' } : row))), rowA);
  await waitIdle(page, 200);
  const closed = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input') === null);
  check(
    'レビュー EB-7: 編集の間に行の種類が替わったら編集を取り消す(値は変えない)',
    (await rowAt(page, rowA)).category === 'D' && opened && closed && (await rowAt(page, rowA)).val === beforeVal,
    { opened, closed, val: (await rowAt(page, rowA)).val, beforeVal },
  );
  await page.evaluate((index) => window.__setRows(window.__rows().map((row, i) => (i === index ? { ...row, category: 'A' } : row))), rowA);
  await waitIdle(page, 150);
}

// ── 一覧とカレンダーの位置(画面の下の行) ──
{
  await page.setViewportSize({ width: 1700, height: 560 });
  await waitIdle(page, 300);
  const bottomRow = await page.evaluate(() => {
    const limit = window.innerHeight;
    let best = -1;
    document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-index]').forEach((element) => {
      const r = element.getBoundingClientRect();
      if (r.bottom <= Math.min(limit, document.querySelector('.ssg-scroll-container').getBoundingClientRect().bottom) - 2) {
        best = Math.max(best, Number(element.getAttribute('data-row-index')));
      }
    });
    return best;
  });
  await cell(page, bottomRow, 'date').click();
  await page.keyboard.press('F2');
  const low = await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  await cell(page, bottomRow, 'slot').click();
  await page.keyboard.press('F2');
  const lowList = await until(() => dtEditor(page), (value) => value.popover?.visible === true);
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  const inside = (state) =>
    state.popover && state.popover.rect.top >= -0.5 && state.popover.rect.bottom <= state.innerHeight + 0.5 &&
    (state.popover.rect.bottom <= state.inputRect.top + 1 || state.popover.rect.top >= state.inputRect.bottom - 1);
  check(
    '画面の下の行: カレンダーと時刻の一覧は画面の中に収まり、入力欄に重ならない',
    bottomRow >= 0 && inside(low) && inside(lowList),
    { bottomRow, calendar: low.popover?.rect, list: lowList.popover?.rect, input: low.inputRect, innerHeight: low.innerHeight },
  );
  await page.setViewportSize({ width: 1700, height: 900 });
  await waitIdle(page, 300);
}

// ── タッチの端末(CDP の模擬。Chromium だけ) ──
if (SUPPORTS.cdp) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (!coarse) {
    skip('タッチの端末: ブラウザの入力欄', 'CDP のタッチの模擬で (pointer: coarse) にならない');
  } else {
    await page.evaluate(() => window.__grid.setActiveCell({ row: 5, col: 4 }));
    await page.evaluate(() => window.__grid.focus());
    await page.keyboard.press('F2');
    await waitIdle(page, 200);
    const time = await page.evaluate(() => document.activeElement?.getAttribute('type') ?? null);
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__grid.setActiveCell({ row: 5, col: 6 }));
    await page.evaluate(() => window.__grid.focus());
    await page.keyboard.press('F2');
    await waitIdle(page, 200);
    const datetime = await page.evaluate(() => ({ type: document.activeElement?.getAttribute('type') ?? null, calendar: document.querySelector('.ssg-date-editor-popover') !== null }));
    await page.keyboard.press('Escape');
    await waitIdle(page, 100);
    check('タッチの端末: 値から開くとブラウザの入力欄(time / datetime-local、カレンダーは出さない)', time === 'time' && datetime.type === 'datetime-local' && !datetime.calendar, { time, datetime });
  }
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await cdp.detach();
} else {
  skip('タッチの端末: ブラウザの入力欄', 'CDP が要る');
}

await page.screenshot({ path: `${OUT}editors-${FRAMEWORK}-${BROWSER}.png` });
check('ページの例外・警告なし', unexpectedPageErrors(pageErrors).length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, [...unexpectedPageErrors(pageErrors), ...(await page.evaluate(() => window.__errors))].slice(0, 5));
await close();

// ── 実アプリの点検の修正(段 6b) ──
{
  const fx = await open('basic', { query: 'ed=1&n=40&xk=1', viewport: { width: 1700, height: 900 } });
  const p6 = fx.page;
  await waitIdle(p6, 300);
  // ED4-01 / ED5-02: 行ごとのエディタの列で、種類の違う行へ Ctrl+D で写すときは文字にしてから写す先の行で読む
  //   (数値の行 A の 0 を select の行 B へ = 文字の '0'。前は数の 0 をそのまま書いた)。
  const valCol = await p6.evaluate(() => window.__grid.getColIndex('val'));
  await p6.evaluate((col) => {
    window.__grid.selectRange({ start: { row: 0, col }, end: { row: 1, col } });
    window.__grid.focus();
  }, valCol);
  await waitIdle(p6, 100);
  await p6.keyboard.press('Control+d');
  await waitIdle(p6, 200);
  const filled = await rowAt(p6, 1);
  check('ED4-01: Ctrl+D で種類の違う行へ写すときは写す先の行のパーサで読む(数の 0 → select の行は文字の "0")', filled.val === '0', { val: filled.val, type: typeof filled.val });
  await p6.keyboard.press(undoKey);
  await waitIdle(p6, 150);

  // ED1-03: 日時のエディタで日を押した後は時刻の部分が選ばれ、打った時刻で置き換わる。
  await cell(p6, 2, 'at2').click();
  await p6.keyboard.press('F2');
  await until(() => dtEditor(p6), (value) => value.popover?.visible === true);
  await p6.locator('.ssg-date-editor-popover .ssg-dp-day:not(.ssg-dp-day--out)').nth(14).click();
  await waitIdle(p6, 150);
  const afterDay = await dtEditor(p6);
  await p6.keyboard.type('1015');
  await p6.keyboard.press('Enter');
  await waitIdle(p6, 200);
  const at2 = (await rowAt(p6, 2)).at2;
  check(
    'ED1-03: 日時で日を押すと時刻の部分が選ばれ、打った「1015」で時刻を置き換える',
    afterDay.open && afterDay.value !== null && afterDay.selected?.[0] === afterDay.value.lastIndexOf(' ') + 1 && typeof at2 === 'string' && at2.endsWith('-15T10:15'),
    { afterDay: { value: afterDay.value, selected: afterDay.selected }, at2 },
  );

  // ED4-02: 検索のある複数選択で、打って Enter はハイライトの候補を足して打った文字を消す(閉じない)。もう一度 Enter で確定。
  await cell(p6, 1, 'members').click();
  await p6.keyboard.press('F2');
  await waitIdle(p6, 200);
  await p6.keyboard.type('高橋 1');
  await waitIdle(p6, 300);
  await p6.keyboard.press('Enter');
  await waitIdle(p6, 150);
  const stillOpen = await msEditor(p6);
  await p6.keyboard.press('Enter');
  await waitIdle(p6, 200);
  const members = (await rowAt(p6, 1)).members;
  check(
    'ED4-02: 検索のある複数選択で打って Enter は候補を足して続け、もう一度 Enter で確定',
    stillOpen.popoverOpen === true && Array.isArray(members) && members.includes('m2') && members.includes('m1'),
    { stillOpen: stillOpen.popoverOpen, members },
  );

  // ED5-01: 貼り付けの発火元(文書のキャレットの位置)が見出しのボタンでも、フォーカスがグリッドにあれば貼り付ける。
  await cell(p6, 3, 'name').click();
  await waitIdle(p6, 100);
  await p6.evaluate(() => {
    const buttons = document.querySelectorAll('.ssg-header-cell .ssg-icon-btn');
    const target = buttons[buttons.length - 1];
    const dt = new DataTransfer();
    dt.setData('text/plain', 'キャレット');
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    if (ev.clipboardData !== dt) Object.defineProperty(ev, 'clipboardData', { value: dt });
    target.dispatchEvent(ev);
  });
  await waitIdle(p6, 200);
  const pastedName = (await rowAt(p6, 3)).name;
  check('ED5-01: 見出しのボタンが発火元の貼り付けでも、フォーカスがグリッドにあればセルへ貼り付ける', pastedName === 'キャレット', { pastedName });
  await p6.keyboard.press(undoKey);
  await waitIdle(p6, 150);

  // ED6-02: 固定行の複数選択のセルもチップ(候補の順)。
  await p6.evaluate(() => window.__setProps({ pinnedTopRows: [{ ...window.__rows()[1], id: -1, tags: ['go', 'ts'] }] }));
  await waitIdle(p6, 250);
  const pinnedChips = await p6.evaluate(() =>
    [...document.querySelectorAll('.ssg-pinned-rows--top .ssg-body-cell[data-ssg-col-key="tags"] .ssg-multi-select-chip')].map((chip) => chip.textContent),
  );
  check('ED6-02: 固定行の複数選択のセルも候補の順のチップ', JSON.stringify(pinnedChips) === JSON.stringify(['TypeScript', 'Go']), { pinnedChips });
  await p6.evaluate(() => window.__setProps({ pinnedTopRows: undefined }));
  await waitIdle(p6, 200);

  // ED3-09 / ED6-01: 複数選択の列の並べ替えは画面の名前(候補の順につないだ文字)で比べる(「デザイン」は英字の名前の後ろ)。
  await p6.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'tags', direction: 'asc' }] }));
  await waitIdle(p6, 250);
  const sortedLabels = await p6.evaluate(() => {
    const data = window.__grid.getExportData({ scope: 'view' });
    const index = data.columns.findIndex((column) => column.key === 'tags');
    return data.rows.map((row) => row[index]?.text ?? '');
  });
  const collator = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });
  const filledLabels = sortedLabels.filter((label) => label !== '');
  const ordered = filledLabels.every((label, index) => index === 0 || collator.compare(filledLabels[index - 1], label) <= 0);
  const blanksLast = sortedLabels.slice(filledLabels.length).every((label) => label === '');
  check('ED3-09: 複数選択の列は名前で並べ、何も選んでいない行は末尾', filledLabels.length > 5 && ordered && blanksLast, { head: sortedLabels.slice(0, 8) });
  await p6.evaluate(() => window.__grid.applyState({ sort: [] }));
  check('段 6b: ページの例外・警告なし', unexpectedPageErrors(fx.pageErrors).length === 0, unexpectedPageErrors(fx.pageErrors).slice(0, 5));
  await fx.close();
}

// ── 英語(?lang=en) ──
{
  const en = await open('basic', { query: `ed=1&n=40&lang=en`, viewport: { width: 1700, height: 900 } });
  await waitIdle(en.page, 300);
  await cell(en.page, 1, 'tags').click();
  const copiedEn = await copyCell(en.page);
  await en.page.keyboard.press('F2');
  const hint = await until(() => msEditor(en.page), (value) => value.popoverOpen);
  await en.page.keyboard.press('Escape');
  await cell(en.page, 1, 'date').click();
  await en.page.keyboard.press('F2');
  const calEn = await until(() => dtEditor(en.page), (value) => value.popover?.visible === true);
  await en.page.keyboard.press('Escape');
  check(
    '英語: 複数選択のコピーは「, 」でつなぎ、一覧の案内とカレンダーの見出しも英語',
    copiedEn === 'TypeScript, Solid, デザイン' && hint.hint === 'Space to select, Enter to save, Esc to cancel' && calEn.popover?.title === 'January 2026',
    { copiedEn, hint: hint.hint, title: calEn.popover?.title },
  );
  check('英語: ページの例外・警告なし', unexpectedPageErrors(en.pageErrors).length === 0, unexpectedPageErrors(en.pageErrors).slice(0, 5));
  await en.close();
}

summary();
process.exit(0);