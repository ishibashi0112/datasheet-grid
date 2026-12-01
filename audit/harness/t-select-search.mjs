// 追加(1.7.0 / 検索できる選択エディタ): select の search / allowFreeText / loadOptions / fillRow の実ブラウザでの確かめ
//   (`?s=basic&ss=1`。列の定義は shared.ts の withSelectSearchColumns = 品目(600 品目の検索 + fillRow)/ 状態(allowFreeText)/
//   スコア(loadOptions。window.__selectSearch の擬似サーバー))。
//   - 打ち始めると絞った一覧から開き、1 件目をハイライト。読み上げの属性(combobox / listbox / option / aria-setsize)。
//   - 先頭が一致する候補が上・途中が一致する候補が下、ひらがなとカタカナ・全角と半角を区別しない、一致した所が太字。
//   - ↓ と Enter で確定 → fillRow の項目も 1 回の onRowsChange で書き、reject の検査に通らない項目は書かない。元に戻すは 1 回。
//   - F2 で今の値の名前を全部選んで開き、一覧は全件で今の値をハイライト。見えている分だけ描き、PageDown でハイライトが見える。
//   - 一致なしの Enter は何もしない / Escape・グリッドの外の押下で取り消し / 候補を押して確定。
//   - allowFreeText: 打った文字を確定(Enter・別のセルの押下)、↓ で候補へ、名前と同じ文字(大文字小文字の違い)は候補の値。
//   - loadOptions: 開いたときの '' の要求・読み込み中の知らせ・約 200ms 待ってからの要求・前の要求の中断・読み込み中の Enter は
//     届いた一覧の 1 件目・失敗と再試行・閉じたら中断。
//   - IME(CDP の模擬。Chromium だけ): 変換中は絞らず確定で絞る、imeDirectInput の確定で絞って開く。
//   - 一覧の位置(下に余地が無ければ上へ)・SSRM の fillRow は updateRows 1 回・ページの例外なし。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/select-search-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, cellText, events, clearEvents, SUPPORTS, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const POPOVER = '.ssg-select-editor-popover--search';
const readEditor = (page) =>
  page.evaluate((popoverSelector) => {
    const input = document.querySelector('input[role="combobox"].ssg-cell-editor-input--search');
    if (!input) return null;
    const popover = document.querySelector(popoverSelector);
    const listbox = popover?.querySelector('[role="listbox"]') ?? null;
    const scroller = listbox?.getBoundingClientRect() ?? null;
    const options = [...(popover?.querySelectorAll('[role="option"]') ?? [])];
    const highlighted = options.find((option) => option.getAttribute('aria-selected') === 'true');
    const label = (option) => option.querySelector('.ssg-select-editor-option-label')?.textContent ?? '';
    const highlightedRect = highlighted?.getBoundingClientRect();
    return {
      value: input.value,
      focused: document.activeElement === input,
      selStart: input.selectionStart,
      selEnd: input.selectionEnd,
      expanded: input.getAttribute('aria-expanded'),
      active: input.getAttribute('aria-activedescendant'),
      autocomplete: input.getAttribute('aria-autocomplete'),
      controls: input.getAttribute('aria-controls'),
      listId: listbox?.id ?? null,
      setsize: options[0]?.getAttribute('aria-setsize') ?? null,
      rendered: options.length,
      labels: options.map(label),
      marks: options.flatMap((option) => [...option.querySelectorAll('mark')].map((mark) => mark.textContent)),
      highlighted: highlighted ? { id: highlighted.id, label: label(highlighted), pos: Number(highlighted.getAttribute('aria-posinset')) } : null,
      highlightedVisible:
        highlightedRect && scroller ? highlightedRect.top >= scroller.top - 0.5 && highlightedRect.bottom <= scroller.bottom + 0.5 : null,
      status: popover?.querySelector('[role="status"]')?.textContent ?? null,
      alert: popover?.querySelector('[role="alert"]')?.textContent ?? null,
      retry: popover?.querySelector('.ssg-select-editor-retry') !== null && popover?.querySelector('.ssg-select-editor-retry') !== undefined,
      inputRect: (() => {
        const r = input.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left };
      })(),
      popoverRect: popover
        ? (() => {
            const r = popover.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
          })()
        : null,
      innerHeight: window.innerHeight,
    };
  }, POPOVER);
// 擬似サーバーの応答を待つ(CPU が混んでいると固定の待ち時間では届かないことがある)。条件を満たした時点の値を返す。
const until = async (read, ok, timeout = 2500) => {
  const start = Date.now();
  let value = await read();
  while (!ok(value) && Date.now() - start < timeout) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    value = await read();
  }
  return value;
};
const rowAt = (page, index) => page.evaluate((i) => window.__rows()[i], index);
const rowsChanges = async (page) => (await events(page, 'onRowsChange')).length;
const undoKey = 'Control+z';

const { page, close, pageErrors } = await open('basic', { query: 'ss=1&n=500', viewport: { width: 1400, height: 800 } });
await waitIdle(page, 400);
await clearEvents(page);

// ── 打ち始め・読み上げ・確定と fillRow・元に戻す ──
{
  const before = await rowAt(page, 0);
  await cell(page, 0, 'custom').click();
  await page.keyboard.type('m6');
  await waitIdle(page, 200);
  const opened = await readEditor(page);
  check(
    '打ち始め: 印字キーで入力欄になり、打った文字(m6)で絞った一覧から開く(60 件。大文字小文字を区別しない)',
    opened && opened.value === 'm6' && opened.focused && opened.setsize === '60' && opened.labels.length > 0 &&
      opened.labels.every((label) => label.includes('M6')),
    opened && { value: opened.value, setsize: opened.setsize, labels: opened.labels.slice(0, 3) },
  );
  check(
    '読み上げ: combobox + aria-autocomplete="list"、aria-expanded / aria-controls が一覧、1 件目のハイライトを aria-activedescendant が指す',
    opened && opened.autocomplete === 'list' && opened.expanded === 'true' && opened.controls !== null && opened.controls === opened.listId &&
      opened.highlighted?.pos === 1 && opened.active === opened.highlighted?.id,
    opened && { autocomplete: opened.autocomplete, expanded: opened.expanded, controls: opened.controls, listId: opened.listId, active: opened.active, highlighted: opened.highlighted },
  );
  check('一致した所が太字(<mark> の中身は M6)', opened && opened.marks.length > 0 && opened.marks.every((mark) => mark === 'M6'), opened?.marks.slice(0, 3));

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await waitIdle(page, 80);
  const moved = await readEditor(page);
  check('↓ を 2 回でハイライトが 3 件目へ', moved?.highlighted?.pos === 3 && moved.highlighted.label === 'ボルト M6 真鍮', moved?.highlighted);
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  const after = await rowAt(page, 0);
  const active = await page.evaluate(() => window.__grid.getActiveCell());
  check(
    'Enter: ハイライトの候補(ボルト M6 真鍮 = c32)を確定し、セルに名前、アクティブセルは下へ',
    (await readEditor(page)) === null && after.custom === 'c32' && (await cellText(page, 0, 'custom')) === 'ボルト M6 真鍮' && active?.row === 1,
    { custom: after.custom, text: await cellText(page, 0, 'custom'), active },
  );
  check(
    'fillRow: 読み取り専用の備考・非表示の列・数量も同じ 1 回の onRowsChange で書く',
    after.note === 'ボルト M6 真鍮 の備考' && after.secret === '42' && after.qty === 7 && (await rowsChanges(page)) === 1,
    { note: after.note, secret: after.secret, qty: after.qty, onRowsChange: await rowsChanges(page) },
  );
  await page.keyboard.press(undoKey);
  await waitIdle(page, 200);
  const undone = await rowAt(page, 0);
  check(
    '元に戻す 1 回で、選んだ値と fillRow の項目がそろって選ぶ前へ戻る',
    undone.custom === before.custom && undone.note === before.note && undone.secret === before.secret && undone.qty === before.qty,
    { before: { custom: before.custom, note: before.note, secret: before.secret, qty: before.qty }, undone: { custom: undone.custom, note: undone.note, secret: undone.secret, qty: undone.qty } },
  );

  // reject の検査に通らない項目(チタンの品目は数量 -1)は書かない
  await clearEvents(page);
  const beforeTitanium = await rowAt(page, 1);
  await cell(page, 1, 'custom').click();
  await page.keyboard.type('p-0006');
  await waitIdle(page, 200);
  const titanium = await readEditor(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  const afterTitanium = await rowAt(page, 1);
  check(
    'fillRow: reject の検査に通らない項目(数量 -1)だけ書かず、ほかの項目は書く(補足の品番 P-0006 で探せる)',
    titanium?.highlighted?.label === 'ボルト M3 チタン' && afterTitanium.custom === 'c5' && afterTitanium.note === 'ボルト M3 チタン の備考' &&
      afterTitanium.qty === beforeTitanium.qty && (await rowsChanges(page)) === 1,
    { highlighted: titanium?.highlighted, custom: afterTitanium.custom, note: afterTitanium.note, qty: [beforeTitanium.qty, afterTitanium.qty] },
  );
}

// ── 並び・ひらがなとカタカナ・全角と半角 ──
{
  await cell(page, 3, 'custom').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 150);
  // ひらがなの「な」(IME を使わない文字の入力。全部選んだ名前を置き換える)
  await page.keyboard.type('な');
  await waitIdle(page, 200);
  const kana = await readEditor(page);
  check(
    '並び: ひらがなの「な」で、先頭が一致する「ナット」が上(150 件 = ナット 100 + ナイロンの品目 50)',
    kana && kana.value === 'な' && kana.setsize === '150' && kana.labels[0]?.startsWith('ナット') && kana.highlighted?.label.startsWith('ナット'),
    kana && { value: kana.value, setsize: kana.setsize, first: kana.labels.slice(0, 2), highlighted: kana.highlighted },
  );
  await page.evaluate((s) => {
    const scroller = document.querySelector(`${s} [role="listbox"]`);
    scroller.scrollTop = scroller.scrollHeight;
  }, POPOVER);
  await waitIdle(page, 150);
  const tail = await readEditor(page);
  check(
    '並び: 一覧の末尾は途中が一致する候補(「… ナイロン」。ナット以外)',
    tail && tail.labels.length > 0 && tail.labels.every((label) => label.endsWith('ナイロン') && !label.startsWith('ナット')),
    tail?.labels.slice(-3),
  );
  check('仮想化: 150 件でも描く候補は十数個', tail && tail.rendered > 0 && tail.rendered < 30, tail?.rendered);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('ｍ６');
  await waitIdle(page, 200);
  const wide = await readEditor(page);
  check('全角の「ｍ６」でも半角の M6 と同じ 60 件', wide?.setsize === '60', wide && { value: wide.value, setsize: wide.setsize });
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
}

// ── F2 で開く・全件・仮想化・PageDown・Escape ──
{
  await clearEvents(page);
  await page.evaluate(() => {
    const next = window.__rows().slice();
    next[4] = { ...next[4], custom: 'c32' };
    window.__setRows(next);
  });
  await waitIdle(page, 150);
  await cell(page, 4, 'custom').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 250);
  const f2 = await readEditor(page);
  check(
    'F2: 今の値の名前を全部選んだ入力欄で開き、一覧は全件(600)で今の値をハイライトし、見える所に出す',
    f2 && f2.value === 'ボルト M6 真鍮' && f2.selStart === 0 && f2.selEnd === f2.value.length && f2.setsize === '600' &&
      f2.highlighted?.label === 'ボルト M6 真鍮' && f2.highlightedVisible === true,
    f2 && { value: f2.value, sel: [f2.selStart, f2.selEnd], setsize: f2.setsize, highlighted: f2.highlighted, visible: f2.highlightedVisible },
  );
  check('仮想化: 600 件でも描く候補は十数個', f2 && f2.rendered > 0 && f2.rendered < 30, f2?.rendered);
  await page.keyboard.press('PageDown');
  await waitIdle(page, 120);
  const paged = await readEditor(page);
  check(
    'PageDown: ハイライトが 8 件先へ動き、一覧がスクロールして見える',
    paged && f2?.highlighted && paged.highlighted?.pos === f2.highlighted.pos + 8 && paged.highlightedVisible === true,
    paged && { highlighted: paged.highlighted, visible: paged.highlightedVisible },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  check('Escape: 取り消して閉じる(値と onRowsChange は変わらない)', (await readEditor(page)) === null && (await rowAt(page, 4)).custom === 'c32' && (await rowsChanges(page)) === 0);
}

// ── 一致なし・候補の押下・グリッドの外の押下 ──
{
  await clearEvents(page);
  await cell(page, 5, 'custom').click();
  await page.keyboard.type('zzz');
  await waitIdle(page, 200);
  const none = await readEditor(page);
  check(
    '一致なし: 「一致する候補がありません」(role="status")、一覧は出さない(aria-expanded="false")',
    none && none.status === '一致する候補がありません' && none.expanded === 'false' && none.listId === null,
    none && { status: none.status, expanded: none.expanded },
  );
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  check('一致なしの Enter は何もしない(開いたまま)', (await readEditor(page))?.value === 'zzz');
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  const beforeClick = await rowAt(page, 6);
  await cell(page, 6, 'custom').dblclick();
  await waitIdle(page, 250);
  const options = page.locator(`${POPOVER} [role="option"]`);
  const secondLabel = await options.nth(1).locator('.ssg-select-editor-option-label').textContent();
  await options.nth(1).click();
  await waitIdle(page, 250);
  const clicked = await rowAt(page, 6);
  check(
    'ダブルクリックで開き、候補を押すと確定する',
    (await readEditor(page)) === null && clicked.custom !== beforeClick.custom && (await cellText(page, 6, 'custom')) === secondLabel,
    { secondLabel, text: await cellText(page, 6, 'custom') },
  );

  await clearEvents(page);
  const beforeBlur = await rowAt(page, 7);
  await cell(page, 7, 'custom').click();
  await page.keyboard.type('m8');
  await waitIdle(page, 200);
  const rootBottom = await page.evaluate(() => document.querySelector('.ssg-root').getBoundingClientRect().bottom);
  await page.mouse.click(20, Math.min(rootBottom + 40, 780));
  await waitIdle(page, 250);
  check(
    'グリッドの外を押すと取り消し(候補だけの列)',
    (await readEditor(page)) === null && (await rowAt(page, 7)).custom === beforeBlur.custom && (await rowsChanges(page)) === 0,
    { custom: (await rowAt(page, 7)).custom },
  );
}

// ── allowFreeText(状態の列。右に固定) ──
{
  await cell(page, 8, 'status').click();
  await page.keyboard.type('urgent');
  await waitIdle(page, 200);
  const free = await readEditor(page);
  check('allowFreeText: 打っている間はハイライトしない', free && free.value === 'urgent' && free.highlighted === null && free.active === null, free && { highlighted: free.highlighted, active: free.active });
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  check('allowFreeText: Enter で打った文字を書く', (await rowAt(page, 8)).status === 'urgent', (await rowAt(page, 8)).status);

  await cell(page, 9, 'status').click();
  await page.keyboard.type('p');
  await waitIdle(page, 200);
  const typedP = await readEditor(page);
  await page.keyboard.press('ArrowDown');
  await waitIdle(page, 80);
  const down = await readEditor(page);
  check(
    'allowFreeText: ↓ で候補へ入る(先頭が一致する pending が上、途中の open が下)',
    typedP?.labels.join(',') === 'pending,open' && typedP.highlighted === null && down?.highlighted?.label === 'pending',
    { labels: typedP?.labels, highlighted: down?.highlighted },
  );
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  check('allowFreeText: ハイライトした候補を Enter で確定', (await rowAt(page, 9)).status === 'pending');

  await cell(page, 10, 'status').click();
  await page.keyboard.type('CLOSED');
  await page.keyboard.press('Tab');
  await waitIdle(page, 200);
  check('allowFreeText: 名前と同じ文字(大文字小文字の違い)は候補の値で書く(Tab)', (await rowAt(page, 10)).status === 'closed', (await rowAt(page, 10)).status);

  await cell(page, 11, 'status').click();
  await page.keyboard.type('later');
  await waitIdle(page, 150);
  await cell(page, 14, 'name').click();
  await waitIdle(page, 250);
  check(
    'allowFreeText: 別のセルを押す(フォーカスが外れる)と打った文字を確定し、押したセルがアクティブ',
    (await rowAt(page, 11)).status === 'later' && (await page.evaluate(() => window.__grid.getActiveCell()))?.row === 14,
    { status: (await rowAt(page, 11)).status, active: await page.evaluate(() => window.__grid.getActiveCell()) },
  );
}

// ── loadOptions(スコアの列) ──
{
  await page.evaluate(() => {
    window.__selectSearch.latency = 300;
    window.__selectSearch.calls.length = 0;
  });
  const calls = () => page.evaluate(() => window.__selectSearch.calls.map((call) => ({ ...call })));
  await cell(page, 1, 'score').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 120);
  const loading = await readEditor(page);
  const firstCalls = await calls();
  check(
    'loadOptions: 開いたときに空の文字で 1 回、読み込み中は「候補を取得中…」(role="status")',
    firstCalls.length === 1 && firstCalls[0].query === '' && loading?.status === '候補を取得中…' && loading.expanded === 'false',
    { calls: firstCalls, status: loading?.status },
  );
  await waitIdle(page, 400);
  const loaded = await readEditor(page);
  check('loadOptions: 届いたら一覧(40 件)', loaded?.setsize === '40' && loaded.status === null, loaded && { setsize: loaded.setsize, status: loaded.status });
  // 前の要求が届く前に次の文字の要求が出るよう、応答を遅くする
  await page.evaluate(() => {
    window.__selectSearch.latency = 600;
  });
  await page.keyboard.type('1');
  await waitIdle(page, 100);
  const debounced = (await calls()).length;
  await waitIdle(page, 200);
  const sent = await calls();
  check('loadOptions: 打ってから約 200ms 待って要求する(100ms では送らない)', debounced === 1 && sent.length === 2 && sent[1].query === '1', { debounced, sent });
  await page.keyboard.type('2');
  await waitIdle(page, 300);
  const replaced = await calls();
  check('loadOptions: 新しい文字で呼ぶ前に前の要求を中断する', replaced.length === 3 && replaced[1].aborted === true && replaced[2].query === '12', replaced);
  const twelve = await until(() => readEditor(page), (editor) => editor?.status === null && editor.setsize !== '40');
  check('loadOptions: 届いた一覧(ランク 12 の 1 件)をハイライト', twelve?.setsize === '1' && twelve.highlighted?.label === 'ランク 12', twelve && { setsize: twelve.setsize, highlighted: twelve.highlighted });
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  check('loadOptions: Enter で確定', (await rowAt(page, 1)).score === 'r12', (await rowAt(page, 1)).score);

  // 読み込み中の Enter は、届いた一覧の 1 件目で確定する(待っている文字の要求はすぐ送る)
  await page.evaluate(() => {
    window.__selectSearch.latency = 300;
  });
  await cell(page, 2, 'score').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 450);
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await waitIdle(page, 150);
  const stillOpen = await readEditor(page);
  await waitIdle(page, 450);
  check(
    'loadOptions: 打ってすぐの Enter は、前の一覧ではなく届いた一覧の 1 件目(ランク 3)で確定する',
    stillOpen !== null && (await readEditor(page)) === null && (await rowAt(page, 2)).score === 'r3',
    { stillOpen: stillOpen !== null, score: (await rowAt(page, 2)).score },
  );

  // 失敗と再試行
  await page.evaluate(() => {
    window.__selectSearch.failNext = 1;
  });
  await cell(page, 3, 'score').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 450);
  const failed = await readEditor(page);
  check(
    'loadOptions: 失敗したら「候補の取得に失敗しました」(role="alert")と再試行のボタン',
    failed?.alert?.includes('候補の取得に失敗しました') && failed.retry === true,
    failed && { alert: failed.alert, retry: failed.retry },
  );
  await page.locator(`${POPOVER} .ssg-select-editor-retry`).click();
  await waitIdle(page, 120);
  const retrying = await readEditor(page);
  await waitIdle(page, 450);
  const retried = await readEditor(page);
  check(
    'loadOptions: 再試行で取り直して一覧を出す(入力欄にフォーカスのまま)',
    retrying?.status === '候補を取得中…' && retried?.setsize === '40' && retried.focused,
    { retrying: retrying?.status, setsize: retried?.setsize, focused: retried?.focused },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  // 閉じたら中断
  await page.evaluate(() => {
    window.__selectSearch.latency = 1000;
  });
  await cell(page, 4, 'score').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 100);
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  const closedCalls = await calls();
  check('loadOptions: エディタを閉じると読み込み中の要求を中断する', closedCalls.at(-1)?.aborted === true, closedCalls.at(-1));
  await page.evaluate(() => {
    window.__selectSearch.latency = 150;
  });
}

// ── 1.7.0 の実アプリの点検の修正(audit/dogfood/2026-12-01-select-search) ──
{
  // Solid 版の開発時の知らせ(EFFECT_RELAY_TEAR。S5-02)を数える。
  const relayTears = [];
  page.on('console', (message) => {
    if (message.text().includes('EFFECT_RELAY_TEAR')) {
      relayTears.push(message.text().slice(0, 200));
    }
  });

  // S1-03: 長音の「ー」もハイフンと同じ(IME をオンのまま打った品番)
  await cell(page, 15, 'custom').click();
  await page.keyboard.type('pー0010');
  await waitIdle(page, 200);
  const dashed = await readEditor(page);
  check(
    '点検 S1-03: 「pー0010」(長音)でも品番 P-0010 の 1 件に当たる',
    dashed?.setsize === '1' && dashed.highlighted?.label === 'ボルト M3 炭素鋼',
    dashed && { value: dashed.value, setsize: dashed.setsize, highlighted: dashed.highlighted },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  // S5-01: 一覧が止まったマウスの下に開いても、ポインタを動かすまではハイライトを変えない(F2 → Enter で今の値のまま)
  await clearEvents(page);
  const box = await cell(page, 16, 'custom').boundingBox();
  await cell(page, 16, 'custom').click();
  const currentLabel = await cellText(page, 16, 'custom');
  await page.mouse.move(box.x + 40, box.y + box.height + 70);
  await waitIdle(page, 100);
  await page.keyboard.press('F2');
  await waitIdle(page, 300);
  const stationary = await readEditor(page);
  check(
    '点検 S5-01: 止まったマウスの下に開いた一覧は、今の値をハイライトしたまま',
    stationary?.highlighted?.label === currentLabel && stationary.popoverRect && stationary.popoverRect.top < box.y + box.height + 70,
    stationary && { highlighted: stationary.highlighted, currentLabel, popover: stationary.popoverRect },
  );
  await page.mouse.move(box.x + 46, box.y + box.height + 72);
  await waitIdle(page, 120);
  const movedMouse = await readEditor(page);
  check('点検 S5-01: ポインタを動かすと乗せた候補をハイライト', movedMouse?.highlighted && movedMouse.highlighted.label !== currentLabel, movedMouse?.highlighted);
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  await cell(page, 16, 'custom').click();
  await page.mouse.move(box.x + 40, box.y + box.height + 70);
  await page.keyboard.press('F2');
  await waitIdle(page, 300);
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  check('点検 S5-01: F2 → Enter は書かない(今の値のまま)', (await rowsChanges(page)) === 0 && (await cellText(page, 16, 'custom')) === currentLabel, {
    onRowsChange: await rowsChanges(page),
    text: await cellText(page, 16, 'custom'),
  });
  await page.mouse.move(5, 5);

  // S3-07 / S6-02: 自由入力の列で合う候補が無い文字は一覧を出さない。文字を全部消した Enter は空を書く。
  await cell(page, 17, 'status').click();
  await page.keyboard.type('zzz');
  await waitIdle(page, 200);
  const noMatch = await readEditor(page);
  check(
    '点検 S3-07: 自由入力の列で合う候補が無い文字では一覧を出さない',
    noMatch?.value === 'zzz' && noMatch.popoverRect === null && noMatch.expanded === 'false',
    noMatch && { popover: noMatch.popoverRect, expanded: noMatch.expanded, status: noMatch.status },
  );
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  await cell(page, 17, 'status').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 200);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await waitIdle(page, 150);
  const cleared = await readEditor(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  check(
    '点検 S6-02: 文字を全部消すとハイライトを外し、Enter で空を書く',
    cleared?.value === '' && cleared.highlighted === null && (await rowAt(page, 17)).status === '',
    { highlighted: cleared?.highlighted, status: (await rowAt(page, 17)).status },
  );

  // S2-01 / S3-01: 取得中の Enter で確定を待つ間に打った文字は、下のセルの打ち始め
  await page.evaluate(() => {
    window.__selectSearch.latency = 300;
  });
  await cell(page, 5, 'score').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 450);
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await page.keyboard.type('1');
  const forwarded = await until(
    () => readEditor(page),
    (editor) => editor !== null && editor.value === '1',
    2500,
  );
  const forwardActive = await page.evaluate(() => window.__grid.getActiveCell());
  check(
    '点検 S2-01: 取得中の Enter の後に打った「1」は、確定した後の下のセルの打ち始めになる',
    (await rowAt(page, 5)).score === 'r3' && forwarded?.value === '1' && forwardActive?.row === 6,
    { score: (await rowAt(page, 5)).score, value: forwarded?.value, active: forwardActive },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 400);

  // S4-05 / S2-06: 打った後に失敗したら Enter で取り直す
  await cell(page, 7, 'score').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 450);
  await page.evaluate(() => {
    window.__selectSearch.failNext = 1;
  });
  await page.keyboard.type('5');
  const failedTyped = await until(() => readEditor(page), (editor) => editor?.alert != null, 2500);
  await page.keyboard.press('Enter');
  const retriedByEnter = await until(() => readEditor(page), (editor) => editor?.setsize != null, 2500);
  check(
    '点検 S4-05: 打った後の失敗は Enter で取り直す(確定しない)',
    failedTyped?.alert?.includes('候補の取得に失敗しました') && retriedByEnter?.value === '5' && retriedByEnter.highlighted?.label === 'ランク 5',
    { alert: failedTyped?.alert, value: retriedByEnter?.value, highlighted: retriedByEnter?.highlighted },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  await page.evaluate(() => {
    window.__selectSearch.latency = 150;
  });

  // S6-07: 編集しているセルがスクロールで見えなくなったら一覧を隠し、戻ると出す
  await cell(page, 2, 'custom').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 250);
  const scrollBy = (top) =>
    page.evaluate((value) => {
      const container = document.querySelector('.ssg-scroll-container');
      container.scrollTop = value;
    }, top);
  const visibility = () =>
    page.evaluate((selector) => {
      const popover = document.querySelector(selector);
      return popover ? getComputedStyle(popover).visibility : null;
    }, POPOVER);
  const shown = await visibility();
  await scrollBy(900);
  await waitIdle(page, 200);
  const hidden = await visibility();
  await scrollBy(0);
  await waitIdle(page, 200);
  const back = await visibility();
  check('点検 S6-07: セルがスクロールで見えなくなると一覧を隠し、戻ると出す', shown === 'visible' && hidden === 'hidden' && back === 'visible', {
    shown,
    hidden,
    back,
  });
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  check('点検 S5-02: 開発時の知らせ EFFECT_RELAY_TEAR が出ない', relayTears.length === 0, relayTears.slice(0, 3));
}

// ── IME(CDP の模擬) ──
if (SUPPORTS.cdp) {
  const cdp = await page.context().newCDPSession(page);
  await cell(page, 12, 'custom').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 200);
  await cdp.send('Input.imeSetComposition', { text: 'ぼ', selectionStart: 1, selectionEnd: 1 });
  await cdp.send('Input.imeSetComposition', { text: 'ぼると', selectionStart: 3, selectionEnd: 3 });
  await waitIdle(page, 200);
  const composing = await readEditor(page);
  await cdp.send('Input.insertText', { text: 'ボルト' });
  await waitIdle(page, 200);
  const committed = await readEditor(page);
  check(
    'IME: 変換中は絞らず(600 件のまま)、確定した「ボルト」で絞る(100 件)',
    composing?.setsize === '600' && committed?.value === 'ボルト' && committed.setsize === '100',
    { composing: composing && { value: composing.value, setsize: composing.setsize }, committed: committed && { value: committed.value, setsize: committed.setsize } },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  await page.evaluate(() => window.__setProps({ imeDirectInput: true }));
  await waitIdle(page, 200);
  await cell(page, 13, 'custom').click();
  await waitIdle(page, 150);
  await cdp.send('Input.imeSetComposition', { text: 'な', selectionStart: 1, selectionEnd: 1 });
  await cdp.send('Input.imeSetComposition', { text: 'なっと', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.insertText', { text: 'ナット' });
  await waitIdle(page, 300);
  const direct = await readEditor(page);
  check(
    'imeDirectInput: セルを選んだまま変換して確定すると、その文字で絞った一覧から開く',
    direct?.value === 'ナット' && direct.setsize === '100' && direct.focused,
    direct && { value: direct.value, setsize: direct.setsize, focused: direct.focused },
  );
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__setProps({ imeDirectInput: false }));
  await waitIdle(page, 200);
} else {
  skip('IME の変換と imeDirectInput', 'CDP の変換の模擬が要る');
}

// ── 一覧の位置 ──
{
  await cell(page, 2, 'custom').click();
  await page.keyboard.press('F2');
  await waitIdle(page, 250);
  const below = await readEditor(page);
  check(
    '一覧の位置: 下に余地があればセルのすぐ下、画面の中',
    below?.popoverRect && below.popoverRect.top >= below.inputRect.bottom - 1 && below.popoverRect.bottom <= below.innerHeight,
    below && { popover: below.popoverRect, input: below.inputRect },
  );
  await page.screenshot({ path: `${OUT}select-search-${FRAMEWORK}-${BROWSER}.png` });
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
}

check('ページの例外なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
await close();

// ── 画面の下端では一覧を上へ ──
{
  const { page: low, close: closeLow, pageErrors: lowErrors } = await open('basic', { query: 'ss=1&n=500', viewport: { width: 1400, height: 520 } });
  await waitIdle(low, 400);
  const lastIndex = await low.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-index]')];
    const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
    const visible = rows.filter((row) => row.getBoundingClientRect().bottom <= sc.bottom - 20);
    return Math.max(...visible.map((row) => Number(row.getAttribute('data-row-index'))));
  });
  await cell(low, lastIndex, 'custom').click();
  await low.keyboard.press('F2');
  await waitIdle(low, 250);
  const above = await readEditor(low);
  check(
    '一覧の位置: 下に余地が無ければセルの上へ出し、画面に収める',
    above?.popoverRect && above.popoverRect.bottom <= above.inputRect.top + 1 && above.popoverRect.top >= 0,
    above && { lastIndex, popover: above.popoverRect, input: above.inputRect, innerHeight: above.innerHeight },
  );
  await low.keyboard.press('Escape');
  check('ページの例外なし(下端)', unexpectedPageErrors(lowErrors).length === 0, unexpectedPageErrors(lowErrors));
  await closeLow();
}

// ── SSRM の fillRow は updateRows 1 回 ──
{
  const { page: ssrm, close: closeSsrm, pageErrors: ssrmErrors } = await open('ssrm', { query: 'ss=1' });
  await waitIdle(ssrm, 600);
  await ssrm.evaluate(() => {
    window.__ssrm.updates.length = 0;
  });
  await cell(ssrm, 0, 'custom').click();
  await ssrm.keyboard.type('p-0100');
  await waitIdle(ssrm, 200);
  await ssrm.keyboard.press('Enter');
  await waitIdle(ssrm, 400);
  const updates = await ssrm.evaluate(() => window.__ssrm.updates.map((batch) => batch.map((update) => ({ id: update.row.id, custom: update.row.custom, note: update.row.note, secret: update.row.secret, qty: update.row.qty }))));
  check(
    'SSRM: 選んだ値と fillRow の項目を updateRows 1 回(1 行)で書き戻す',
    updates.length === 1 && updates[0].length === 1 && updates[0][0].custom === 'c99' && updates[0][0].note === 'ボルト M24 炭素鋼 の備考' && updates[0][0].secret === '109',
    updates,
  );
  check('ページの例外なし(SSRM)', unexpectedPageErrors(ssrmErrors).length === 0, unexpectedPageErrors(ssrmErrors));
  await closeSsrm();
}

summary();