// 受注明細: 入力行 + 行の追跡 + Excel のキー + 既存の機能の組み合わせ
const { setup } = require('./lib.cjs')
const label = process.argv[2] || 'orders-dev'
const base = process.argv[3] || 'http://localhost:5646/'

;(async () => {
  const t = await setup({ label, base })
  const { page, wait, key, step, check, go, ev, box, cellSel, newRowCellSel, clickAt, clickCell, clickSel, shot, logs } = t

  /** getChanges と答え(サーバーの今の行との差)を比べる */
  const verify = async (what) => {
    const r = await ev(() => {
      const g = window.__e6.grids.orders
      const c = g.getChanges()
      const norm = {
        added: (c.added ?? []).map((a) => String(a.rowKey)).sort(),
        removed: (c.removed ?? []).map((a) => String(a.rowKey)).sort(),
        updated: c.rows.map((x) => `${x.rowKey}:${x.columnKeys.join('+')}`).sort(),
      }
      const exp = window.__e6.app.expectedOrderChanges()
      // added の row が今の行と同じか
      const rows = window.__e6.app.ordersRows()
      const byId = new Map(rows.map((x) => [x.id, x]))
      const addedRowsMatch = (c.added ?? []).every((a) => JSON.stringify(a.row) === JSON.stringify(byId.get(a.rowKey)))
      const server = new Map(window.__e6.app.serverOrders().map((x) => [x.id, x]))
      const removedRowsMatch = (c.removed ?? []).every((a) => JSON.stringify(a.row) === JSON.stringify(server.get(a.rowKey)))
      return { norm, exp, addedRowsMatch, removedRowsMatch, counts: { addedCount: c.addedCount, removedCount: c.removedCount, rowCount: c.rowCount, cellCount: c.cellCount } }
    })
    const same = JSON.stringify(r.norm) === JSON.stringify(r.exp)
    check(`getChanges = 答え (${what})`, same, { got: r.norm, expected: r.exp })
    check(`added の row は今の行 (${what})`, r.addedRowsMatch, '')
    check(`removed の row はサーバーの行 (${what})`, r.removedRowsMatch, '')
    return r
  }
  const rowsLen = () => ev(() => window.__e6.app.ordersRows().length)
  const clickNew = async (col, opts) => {
    await ev(() => window.__e6.grids.orders.scrollToBottom())
    await wait(250)
    await clickSel(newRowCellSel(col), opts)
  }
  const newRowState = () => ev(() => document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null)
  const countLog = (ls, name) => ls.filter((l) => l.name === name).length
  const bottomBar = () => ev(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ').trim())

  // ---------- A. 初期と focusNewRow ----------
  step('A 初期と行を追加ボタン')
  await go('orders', 'orders')
  check('初期は入力行が見えない(下の方)', (await ev(() => document.querySelectorAll('.ssg-body-row--new').length)) === 0, '')
  await clickSel('[data-testid="add"]')
  await wait(300)
  {
    const s = await ev(() => {
      const g = window.__e6.grids.orders
      return { active: g.getActiveCell(), focusInGrid: !!document.activeElement?.closest('.ssg-root'), newRows: document.querySelectorAll('.ssg-body-row--new').length, state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), header: document.querySelector('.ssg-body-row--new .ssg-row-header-cell--new')?.innerText, aria: document.querySelector('.ssg-body-row--new [role="rowheader"]')?.getAttribute('aria-label'), placeholder: [...document.querySelectorAll('.ssg-new-row-placeholder')].map((e) => e.innerText), rowindex: document.querySelector('.ssg-body-row--new')?.getAttribute('aria-rowindex'), rowcount: document.querySelector('[role="grid"],[role="treegrid"]')?.getAttribute('aria-rowcount') }
    })
    check('focusNewRow で入力行の得意先へ', s.active && s.active.row === 300 && s.focusInGrid, s)
    check('入力行は 1 つ・empty', s.state === 'empty', s)
    check('行番号の印と名前', s.aria === '新しい行', s)
    check('空の入力行の文字', JSON.stringify(s.placeholder) === JSON.stringify(['得意先を選んで受注を追加']), s)
    t.info = { ...(t.info || {}), a11y: s }
    check('createRow はまだ呼ばない', countLog(await logs(), 'orders.createRow') === 0, '')
  }
  await shot('A-empty-new-row')

  // ---------- B. 得意先を選んで Enter で行になる ----------
  step('B select で Enter')
  await key('Enter') // 開く
  await wait(200)
  {
    const ls = await logs()
    check('編集を始めたら createRow を 1 回', countLog(ls, 'orders.createRow') === 1, ls.map((l) => l.name))
  }
  await key('ArrowDown')
  await key('Enter')
  await wait(200)
  {
    const ls = await logs()
    const len = await rowsLen()
    check('Enter で行になり rows が 301', len === 301, { len })
    check('onRowsChange 1 回', countLog(ls, 'orders.onRowsChange') === 1, ls.map((l) => l.name))
    const act = await ev(() => window.__e6.grids.orders.getActiveCell())
    check('次の入力行の同じ列へ', act && act.row === 301 && act.col === (await ev(() => window.__e6.grids.orders.getColIndex('customer'))), act)
    check('入力行は empty に戻る', (await newRowState()) === 'empty', await newRowState())
    await verify('B')
  }
  await shot('B-added-one', { wait: 600 })

  // ---------- C. Tab で列を進めて最後の列の Tab ----------
  step('C Tab で進めて最後の列の Tab')
  // 得意先(select)を開いて選んで Tab
  await key('Enter')
  await key('ArrowDown')
  await key('ArrowDown')
  await key('Tab')
  check('Tab の後は下書き(draft)', (await newRowState()) === 'draft', await newRowState())
  check('Tab の間は rows が増えない', (await rowsLen()) === 301, '')
  // 品名
  await key('Enter')
  await key('ArrowDown')
  await key('Tab')
  // 数量
  await page.keyboard.type('5')
  await key('Tab')
  // 単価
  await page.keyboard.type('1200')
  await key('Tab')
  {
    const act = await ev(() => {
      const g = window.__e6.grids.orders
      const a = g.getActiveCell()
      return { a, amount: g.getColIndex('amount'), due: g.getColIndex('dueDate') }
    })
    t.info.tabOverComputed = act
  }
  // 計算列にいるなら更に Tab
  if ((await ev(() => window.__e6.grids.orders.getActiveCell()?.col)) === (await ev(() => window.__e6.grids.orders.getColIndex('amount')))) await key('Tab')
  // 納期は Ctrl+; で今日
  await key('Control+;')
  await shot('C-draft-today', { wait: 300 })
  {
    const draftDue = await ev(() => document.querySelector('.ssg-body-row--new [data-ssg-col-key="dueDate"]')?.innerText)
    const today = new Date()
    const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    check('入力行の納期に Ctrl+; で今日(下書き)', draftDue === ymd, { draftDue, ymd })
    check('Ctrl+; でも rows は増えない(下書きのまま)', (await rowsLen()) === 301, await rowsLen())
  }
  await key('Tab')
  // 状態(select、既定 受付)はそのまま Tab
  await key('Tab')
  // 備考
  await page.keyboard.type('Tab test')
  await key('Tab')
  await wait(200)
  {
    const len = await rowsLen()
    const ls = await logs()
    check('最後の列の Tab で行になる', len === 302, { len })
    check('onRowsChange は 1 回', countLog(ls, 'orders.onRowsChange') === 1, ls.map((l) => l.name))
    const act = await ev(() => ({ a: window.__e6.grids.orders.getActiveCell(), c: window.__e6.grids.orders.getColIndex('customer') }))
    check('次の入力行の最初の編集できる列へ', act.a && act.a.row === 302 && act.a.col === act.c, act)
    const last = await ev(() => window.__e6.app.ordersRows().at(-1))
    t.info.cRow = last
    check('行の中身(数量 5・単価 1200・備考)', last.qty === 5 && last.price === 1200 && last.note === 'Tab test' && !!last.dueDate, last)
    await verify('C')
  }

  // ---------- D. ほかの行を押すと行になる / 外を押すと行になる ----------
  step('D 別の行・外を押す')
  await clickNew(('note'))
  await page.keyboard.type('click other')
  await key('Enter') // エディタの Enter = 行になる
  check('Enter(text)で行になる', (await rowsLen()) === 303, await rowsLen())
  // 下書きを作ってエディタを閉じ、ほかの行を押す
  await clickNew(('qty'))
  await page.keyboard.type('9')
  await key('Tab') // 確定して右へ(下書き)
  check('下書き', (await newRowState()) === 'draft', '')
  await clickCell('orders', 'o-3', 'product')
  check('ほかの行を押して行になる', (await rowsLen()) === 304, await rowsLen())
  // 外のボタン
  await clickSel('[data-testid="add"]')
  await page.keyboard.type('x') // select の得意先で x → 何が起きるか
  await wait(200)
  t.info.typeOnSelect = await ev(() => ({ editor: !!document.querySelector('[role="combobox"], [role="listbox"]'), state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') }))
  await key('Escape')
  await key('Escape')
  await clickNew(('qty'))
  await page.keyboard.type('8')
  await key('Tab')
  check('下書き(外の前)', (await newRowState()) === 'draft', await newRowState())
  await clickSel('[data-testid="summary"]')
  await wait(200)
  check('グリッドの外を押して行になる', (await rowsLen()) === 305, await rowsLen())
  await verify('D')
  await shot('D-after-outside', { wait: 500 })

  // ---------- E. Escape で捨てる・createRow の使い回し ----------
  step('E Escape で捨てる')
  await logs()
  await clickNew(('qty'))
  await page.keyboard.type('4')
  await key('Tab')
  check('下書き', (await newRowState()) === 'draft', '')
  await key('Escape')
  await wait(150)
  {
    check('Escape で下書きを捨てる', (await newRowState()) === 'empty' && (await rowsLen()) === 305, { st: await newRowState(), len: await rowsLen() })
    const ls = await logs()
    check('捨てたときは onRowsChange なし', countLog(ls, 'orders.onRowsChange') === 0, ls.map((l) => l.name))
    t.info.createRowAfterEsc = countLog(ls, 'orders.createRow')
  }
  await clickNew(('note'))
  await key('F2')
  await key('Escape') // 何も書かずに閉じる
  await clickNew(('note'))
  await key('F2')
  await key('Escape')
  {
    const ls = await logs()
    check('開いて閉じただけでは createRow を重ねて呼ばない(使い回し)', countLog(ls, 'orders.createRow') <= 1, ls.filter((l) => l.name === 'orders.createRow'))
    t.info.createRowOpenClose = ls.filter((l) => l.name === 'orders.createRow').map((l) => l.data)
  }

  // ---------- F. 入力行への貼り付け ----------
  step('F 入力行へ 3 行を貼る')
  await ev(() => navigator.clipboard.writeText('山田商事\tボルト M6\t3\t100\n佐藤工業\tナット M6\t4\t200\n鈴木電機\tワッシャー\t5\t300'))
  const lenF = await rowsLen()
  await clickNew(('customer'))
  await key('Control+v')
  await wait(200)
  {
    const len = await rowsLen()
    const ls = await logs()
    check('3 行増える', len === lenF + 3, { len, lenF })
    check('onRowsChange 1 回', countLog(ls, 'orders.onRowsChange') === 1, ls.map((l) => l.name))
    await verify('F')
  }
  await key('Control+z')
  check('元に戻す 1 回で 3 行とも消える', (await rowsLen()) === lenF, await rowsLen())
  await verify('F undo')
  await key('Control+y')
  check('やり直しで 3 行', (await rowsLen()) === lenF + 3, await rowsLen())
  await verify('F redo')

  // ---------- G. 並べ替えと絞り込みの間 ----------
  step('G 並べ替え・絞り込みの間')
  await ev(() => window.__e6.grids.orders.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }))
  await wait(300)
  await clickSel('[data-testid="add"]')
  await wait(200)
  {
    const s = await ev(() => {
      const g = window.__e6.grids.orders
      const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].sort((a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex')))
      return { last: rows.at(-1)?.className, active: g.getActiveCell() }
    })
    check('並べ替えの間も入力行は最後', /ssg-body-row--new/.test(s.last ?? ''), s)
  }
  await clickNew(('qty'))
  await page.keyboard.type('999')
  await key('Enter')
  await wait(250)
  {
    const s = await ev(() => {
      const g = window.__e6.grids.orders
      const rows = window.__e6.app.ordersRows()
      const added = rows.at(-1)
      return { vi: g.getViewRowIndex(added.id), added, active: g.getActiveCell(), scrollTop: g.getScrollPosition() }
    })
    t.info.sortedAdd = s
    check('数量 999 の行は並べ替えで先頭へ', s.vi === 0, s)
    check('アクティブセルは次の入力行の数量に留まる', s.active && s.active.row === (await rowsLen()), s)
  }
  await shot('G-sorted-added', { wait: 500 })
  await verify('G sort')
  // 絞り込み
  await ev(() => window.__e6.grids.orders.applyState({ sort: [], filters: { globalText: '山田' } }))
  await wait(400)
  await clickSel('[data-testid="add"]')
  await wait(200)
  await key('Enter')
  await key('ArrowDown') // 佐藤工業など(山田でない)
  await key('Enter')
  await wait(300)
  {
    const s = await ev(() => {
      const g = window.__e6.grids.orders
      const rows = window.__e6.app.ordersRows()
      const added = rows.at(-1)
      return { vi: g.getViewRowIndex(added.id), added: { id: added.id, customer: added.customer }, bar: document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ') }
    })
    t.info.filteredAdd = s
    check('条件に合わない行は見えなくなる(足しては いる)', s.vi === -1 && (await rowsLen()) === lenF + 5, s)
  }
  await shot('G-filtered-added', { wait: 400 })
  await verify('G filter')
  await ev(() => window.__e6.grids.orders.applyState({ filters: { globalText: '' } }))
  await wait(300)

  // ---------- H. Ctrl+D(自前 + excelShortcuts) ----------
  step('H Ctrl+D')
  await logs()
  await clickCell('orders', 'o-2', 'status')
  await clickCell('orders', 'o-5', 'status', { shift: true })
  await key('Control+d')
  await wait(200)
  {
    const ls = await logs()
    const s = await ev(() => window.__e6.app.ordersRows().slice(1, 5).map((r) => r.status))
    t.info.ctrlD = { logs: ls.map((l) => l.name + JSON.stringify(l.data)), statuses: s }
    check('o-2..o-5 の状態が同じ', new Set(s).size === 1, s)
    check('onRowsChange は 1 回(自前と二重にならない)', countLog(ls, 'orders.onRowsChange') === 1, ls.map((l) => `${l.name}${JSON.stringify(l.data)}`))
  }
  await key('Control+z')
  {
    const s = await ev(() => window.__e6.app.ordersRows().slice(1, 5).map((r) => r.status))
    t.info.ctrlDUndo1 = s
    check('元に戻す 1 回で元へ', JSON.stringify(s) === JSON.stringify(['手配中', '保留', '手配中', '受付']), s)
  }
  await verify('H')
  // 1 行だけの Ctrl+D(上の行を写す)
  await clickCell('orders', 'o-7', 'customer')
  await key('Control+d')
  {
    const s = await ev(() => window.__e6.app.ordersRows().slice(5, 7).map((r) => r.customer))
    check('1 行の Ctrl+D は上の行を写す', s[0] === s[1], s)
  }
  // 入力行で Ctrl+D(上の行 = 最後のデータの行を写す?)
  await clickNew(('product'))
  await key('Control+d')
  await wait(200)
  t.info.ctrlDOnNewRow = await ev(() => ({ state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), text: document.querySelector('.ssg-body-row--new [data-ssg-col-key="product"]')?.innerText, len: window.__e6.app.ordersRows().length, last: window.__e6.app.ordersRows().at(-1).product }))
  await shot('H-ctrl-d-new-row', { wait: 300 })
  await key('Escape')
  await verify('H2')

  // ---------- I. Ctrl+R / Ctrl+Enter / Ctrl+; / Shift+Space / Ctrl+Space ----------
  step('I ほかの Excel のキー')
  await clickCell('orders', 'o-9', 'price')
  await clickCell('orders', 'o-9', 'amount', { shift: true })
  await key('Control+r')
  t.info.ctrlRComputed = await ev(() => window.__e6.app.ordersRows()[8])
  await clickCell('orders', 'o-10', 'note')
  await clickCell('orders', 'o-12', 'note', { shift: true })
  await page.keyboard.type('BULK')
  await key('Control+Enter')
  {
    const s = await ev(() => ({ notes: window.__e6.app.ordersRows().slice(9, 12).map((r) => r.note), sel: window.__e6.grids.orders.getSelection(), active: window.__e6.grids.orders.getActiveCell() }))
    check('Ctrl+Enter で 3 セルに同じ値', s.notes.every((n) => n === 'BULK'), s)
    check('選択は残る', s.sel?.type === 'cell' && s.sel.range.start.row !== s.sel.range.end.row, s)
  }
  await key('Control+z')
  {
    const s = await ev(() => window.__e6.app.ordersRows().slice(9, 12).map((r) => r.note))
    check('Ctrl+Enter の元に戻す 1 回', s.every((n) => n !== 'BULK'), s)
  }
  // 入力行で範囲 + Ctrl+Enter: 入力行を含む範囲は作れないはず
  await clickCell('orders', 'o-299', 'note')
  await clickNew(('note'), { shift: true })
  {
    const sel = await ev(() => window.__e6.grids.orders.getSelection())
    t.info.rangeIntoNewRow = sel
  }
  await shot('I-range-into-new-row', { wait: 300 })
  // Shift+Space / Ctrl+Space
  await clickCell('orders', 'o-20', 'product')
  await key('Shift+Space')
  t.info.shiftSpace = await ev(() => ({ sel: window.__e6.grids.orders.getSelection(), editor: !!document.querySelector('[role="group"][aria-label$="を編集"]') }))
  check('Shift+Space で行を選ぶ', t.info.shiftSpace.sel?.type === 'row', t.info.shiftSpace)
  await key('Escape')
  await clickCell('orders', 'o-20', 'product')
  await key('Control+Space')
  t.info.ctrlSpace = await ev(() => window.__e6.grids.orders.getSelection())
  check('Ctrl+Space で列を選ぶ', t.info.ctrlSpace?.type === 'col', t.info.ctrlSpace)
  await shot('I-col-selected', { wait: 300 })
  // 列を選んだまま Delete → 入力行は空のまま
  await key('Delete')
  await wait(200)
  t.info.colDelete = await ev(() => ({ state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), len: window.__e6.app.ordersRows().length, emptied: window.__e6.app.ordersRows().filter((r) => r.product === '').length }))
  check('列の Delete で入力行は下書きにならない', t.info.colDelete.state !== 'draft', t.info.colDelete)
  await key('Control+z')
  // 入力行で Shift+Space
  await clickNew(('note'))
  await key('Shift+Space')
  t.info.shiftSpaceOnNewRow = await ev(() => ({ sel: window.__e6.grids.orders.getSelection(), state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), editor: !!document.querySelector('[role="group"][aria-label$="を編集"]'), len: window.__e6.app.ordersRows().length }))
  await key('Escape')
  await key('Escape')
  await verify('I')

  // ---------- J. 切り取りと貼り付け(入力行へ) ----------
  step('J 切り取り → 入力行へ貼る')
  await clickCell('orders', 'o-14', 'note')
  const before14 = await ev(() => window.__e6.app.ordersRows()[13].note)
  await ev(() => window.__e6.grids.orders.applyRows((p) => p.map((r) => (r.id === 'o-14' ? { ...r, note: '移す備考' } : r))))
  await wait(150)
  await clickCell('orders', 'o-14', 'note')
  await key('Control+x')
  await shot('J-cut-single', { wait: 300, clip: { x: 900, y: 150, width: 480, height: 300 } })
  await clickNew(('note'))
  await key('Control+v')
  await wait(200)
  {
    const s = await ev(() => ({ o14: window.__e6.app.ordersRows().find((r) => r.id === 'o-14').note, last: window.__e6.app.ordersRows().at(-1), len: window.__e6.app.ordersRows().length }))
    t.info.cutToNewRow = s
    check('切り取った元は空になる', s.o14 === '', s)
    check('入力行へ貼ると行になる', s.last.note === '移す備考', s)
  }
  await key('Control+z')
  {
    const s = await ev(() => ({ o14: window.__e6.app.ordersRows().find((r) => r.id === 'o-14').note, last: window.__e6.app.ordersRows().at(-1).note }))
    check('元に戻す 1 回で両方戻る', s.o14 === '移す備考' && s.last !== '移す備考', s)
  }
  void before14
  // 範囲の切り取り → 1 行下へ(重なる)
  await clickCell('orders', 'o-15', 'customer')
  await clickCell('orders', 'o-16', 'product', { shift: true })
  const beforeMove = await ev(() => window.__e6.app.ordersRows().slice(14, 17).map((r) => [r.customer, r.product]))
  await key('Control+x')
  await clickCell('orders', 'o-16', 'customer')
  await key('Control+v')
  {
    const after = await ev(() => window.__e6.app.ordersRows().slice(14, 17).map((r) => [r.customer, r.product]))
    t.info.overlapMove = { beforeMove, after }
    check('重なる位置へ移す', after[0][0] === '' && after[0][1] === '' && JSON.stringify(after[1]) === JSON.stringify(beforeMove[0]) && JSON.stringify(after[2]) === JSON.stringify(beforeMove[1]), { beforeMove, after })
  }
  await key('Control+z')
  await verify('J')

  // ---------- K. フィルハンドル・検索・行ドラッグ・展開トグルと入力行 ----------
  step('K ほかの機能と入力行')
  await clickNew(('qty'))
  {
    const s = await ev(() => ({ fill: document.querySelectorAll('.ssg-fill-handle').length, toggle: document.querySelector('.ssg-body-row--new .ssg-detail-toggle') !== null, drag: document.querySelector('.ssg-body-row--new .ssg-row-drag-handle') !== null, checkbox: document.querySelector('.ssg-body-row--new .ssg-row-checkbox') !== null }))
    t.info.newRowDecor = s
    check('入力行にフィルハンドルなし', s.fill === 0, s)
    check('入力行に展開トグル・掴み手・チェックなし', !s.toggle && !s.drag && !s.checkbox, s)
  }
  await shot('K-new-row-active', { wait: 300 })
  // 下書きを作って検索
  await page.keyboard.type('77')
  await key('Tab')
  await key('Control+f')
  await page.keyboard.type('得意先を選んで')
  await wait(300)
  t.info.findPlaceholder = await ev(() => document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' '))
  await page.keyboard.press('Control+a')
  await page.keyboard.type('77')
  await wait(300)
  t.info.findDraft = await ev(() => ({ bar: document.querySelector('.ssg-find-bar')?.innerText.replace(/\s+/g, ' '), marksInNewRow: document.querySelectorAll('.ssg-body-row--new .ssg-find-mark').length, state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), len: window.__e6.app.ordersRows().length }))
  check('検索は入力行(下書き)に当たらない', t.info.findDraft.marksInNewRow === 0, t.info.findDraft)
  await shot('K-find-draft', { wait: 300 })
  await key('Escape')
  t.info.afterFindEscape = await ev(() => ({ state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), len: window.__e6.app.ordersRows().length, active: window.__e6.grids.orders.getActiveCell() }))
  // 下書きがあるまま全選択
  await clickCell('orders', 'o-299', 'note')
  t.info.afterClickOther = await ev(() => ({ state: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row'), len: window.__e6.app.ordersRows().length }))
  await clickSel('.ssg-header-row [role="checkbox"], .ssg-corner [role="checkbox"], [aria-label="すべての行を選択"]').catch(() => {})
  t.info.selectAll = await ev(() => ({ count: window.__e6.grids.orders.getSelectedRowCount(), newRowChecked: document.querySelector('.ssg-body-row--new .ssg-row-checkbox')?.getAttribute('aria-checked') ?? null }))
  await ev(() => window.__e6.grids.orders.clearRowSelection())
  // 行ドラッグで入力行の下へ
  await ev(() => window.__e6.grids.orders.scrollToBottom())
  await wait(300)
  {
    const len0 = await rowsLen()
    const lastKey = await ev(() => window.__e6.app.ordersRows().at(-3).id)
    const h = await box(`.ssg-body-row[data-row-key="${lastKey}"] .ssg-row-drag-handle`)
    const nr = await box('.ssg-body-row--new[data-pane="left"]')
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 12; i += 1) await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + ((nr.y + nr.height * 0.9 - (h.y + h.height / 2)) * i) / 12)
    await shot('K-drag-over-new-row', { wait: 100 })
    await page.mouse.up()
    await wait(500)
    const after = await ev(() => ({ ids: window.__e6.app.ordersRows().slice(-3).map((r) => r.id), len: window.__e6.app.ordersRows().length }))
    t.info.dragBelowNewRow = { lastKey, after, len0 }
    check('入力行の下へは落ちない(行は末尾まで)', after.len === len0, after)
  }
  await verify('K')

  // ---------- L. 行を消す・取り消す・元に戻す ----------
  step('L 行を消す')
  await ev(() => window.__e6.grids.orders.scrollToTop())
  await wait(200)
  await clickSel('.ssg-body-row[data-row-key="o-2"] .ssg-row-checkbox')
  await clickSel('.ssg-body-row[data-row-key="o-4"] .ssg-row-checkbox')
  await clickSel('[data-testid="delete"]')
  await wait(200)
  await verify('L delete')
  t.info.barAfterDelete = await bottomBar()
  await shot('L-deleted', { wait: 400 })
  await clickCell('orders', 'o-5', 'product')
  await key('Control+z')
  await verify('L undo')
  check('元に戻すで o-2 / o-4 が戻る', (await ev(() => window.__e6.app.ordersRows().slice(0, 5).map((r) => r.id).join(','))) === 'o-1,o-2,o-3,o-4,o-5', await ev(() => window.__e6.app.ordersRows().slice(0, 5).map((r) => r.id)))
  await key('Control+y')
  await verify('L redo')
  // セルを直して、revertChanges
  await clickCell('orders', 'o-6', 'qty')
  await page.keyboard.type('66')
  await key('Enter')
  const beforeRevert = await ev(() => window.__e6.grids.orders.getChanges())
  t.info.lenBeforeRevert = await rowsLen()
  t.info.beforeRevert = { added: beforeRevert.addedCount, removed: beforeRevert.removedCount, cells: beforeRevert.cellCount }
  await clickSel('[data-testid="revert"]')
  await wait(300)
  {
    const s = await ev(() => ({ ids: window.__e6.app.ordersRows().slice(0, 5).map((r) => r.id), len: window.__e6.app.ordersRows().length, c: window.__e6.grids.orders.getChanges() }))
    t.info.afterRevert = { ids: s.ids, len: s.len, added: s.c.addedCount, removed: s.c.removedCount, cells: s.c.cellCount }
    check('revertChanges で 300 行・o-2/o-4 が元の場所', s.len === 300 && s.ids.join(',') === 'o-1,o-2,o-3,o-4,o-5', t.info.afterRevert)
    check('revertChanges で 0 件', s.c.addedCount === 0 && s.c.removedCount === 0 && s.c.cellCount === 0, t.info.afterRevert)
  }
  await verify('L revert')
  await clickCell('orders', 'o-5', 'product')
  await key('Control+z')
  check('revertChanges を元に戻す 1 回', (await rowsLen()) === t.info.lenBeforeRevert, { now: await rowsLen(), before: t.info.lenBeforeRevert })
  await verify('L revert undo')

  // ---------- M. 保存(成功)・採番を asSaved で取り込む ----------
  step('M 保存')
  await clickSel('[data-testid="save"]')
  await wait(1300)
  {
    const s = await ev(() => ({ c: window.__e6.grids.orders.getChanges(), exp: window.__e6.app.expectedOrderChanges(), msg: document.querySelector('[data-testid="message"]')?.innerText, nos: window.__e6.app.ordersRows().slice(-8).map((r) => r.orderNo) }))
    t.info.afterSave = { msg: s.msg, nos: s.nos, added: s.c.addedCount, removed: s.c.removedCount, cells: s.c.cellCount, exp: s.exp }
    check('保存の後は 0 件', s.c.addedCount === 0 && s.c.removedCount === 0 && s.c.cellCount === 0, t.info.afterSave)
    check('足した行に受注番号が入る', s.nos.every((n) => /^J2026/.test(n)), s.nos)
    const marks = await ev(() => ({ added: document.querySelectorAll('.ssg-row-header-cell--added').length, unsaved: document.querySelectorAll('.ssg-body-cell--unsaved').length }))
    check('印が消える', marks.added === 0 && marks.unsaved === 0, marks)
  }
  await verify('M')
  await shot('M-saved', { wait: 400 })

  // ---------- N. 保存を待つ間に足す・直す・消す ----------
  step('N 保存を待つ間')
  await clickSel('[data-testid="add"]')
  await key('Enter')
  await key('ArrowDown')
  await key('Enter') // 1 行足す(n-a)
  await clickCell('orders', 'o-20', 'note')
  await page.keyboard.type('before save')
  await key('Enter')
  await clickSel('[data-testid="save"]')
  // 保存の途中
  await clickSel('[data-testid="add"]')
  await key('Enter')
  await key('ArrowDown')
  await key('ArrowDown')
  await key('Enter') // もう 1 行(待つ間)
  await clickCell('orders', 'o-20', 'note')
  await key('F2')
  await page.keyboard.press('End')
  await page.keyboard.type(' and during')
  await key('Enter')
  const midAdded = await ev(() => window.__e6.app.ordersRows().at(-1).id)
  await clickSel('.ssg-body-row[data-row-key="o-21"] .ssg-row-checkbox')
  await clickSel('[data-testid="delete"]')
  // 足したばかりの行の数量も直す
  await clickCell('orders', midAdded, 'qty')
  await page.keyboard.type('3')
  await key('Enter')
  await wait(1400)
  {
    const s = await ev(() => ({ c: window.__e6.grids.orders.getChanges(), msg: document.querySelector('[data-testid="message"]')?.innerText }))
    t.info.saveDuring = { msg: s.msg, added: (s.c.added ?? []).map((a) => a.rowKey), removed: (s.c.removed ?? []).map((a) => a.rowKey), rows: s.c.rows.map((r) => `${r.rowKey}:${r.columnKeys}`), midAdded }
    check('待つ間に足した行は追加のまま', t.info.saveDuring.added.length === 1 && t.info.saveDuring.added[0] === midAdded, t.info.saveDuring)
    check('待つ間に消した行は削除のまま', t.info.saveDuring.removed.join() === 'o-21', t.info.saveDuring)
    check('待つ間に直したセルは未保存', t.info.saveDuring.rows.includes('o-20:note'), t.info.saveDuring)
  }
  await verify('N')

  // ---------- O. 保存の失敗 ----------
  step('O 保存の失敗')
  await clickSel('[data-testid="fail"]')
  const beforeFail = await ev(() => window.__e6.grids.orders.getChanges())
  await clickSel('[data-testid="save"]')
  await wait(1300)
  {
    const after = await ev(() => window.__e6.grids.orders.getChanges())
    check('失敗したら未保存のまま', JSON.stringify(after) === JSON.stringify(beforeFail), { before: beforeFail.addedCount, after: after.addedCount })
  }
  await clickSel('[data-testid="fail"]')
  await verify('O')

  // ---------- P. 最新を取り込む(asSaved)で足した行・消した行が残る ----------
  step('P 最新を取り込む')
  await clickSel('[data-testid="refresh"]')
  await wait(800)
  {
    const s = await ev(() => ({ c: window.__e6.grids.orders.getChanges(), o50: window.__e6.app.ordersRows().find((r) => r.id === 'o-50')?.status, o21: window.__e6.app.ordersRows().some((r) => r.id === 'o-21') }))
    t.info.refresh = { added: (s.c.added ?? []).map((a) => a.rowKey), removed: (s.c.removed ?? []).map((a) => a.rowKey), o50: s.o50, o21Present: s.o21 }
    check('取り込み後も足した行と消した行が残る', t.info.refresh.added.length === 1 && t.info.refresh.removed.join() === 'o-21' && !s.o21, t.info.refresh)
  }
  await verify('P')
  // 保存して片付ける
  await clickSel('[data-testid="save"]')
  await wait(1300)
  await verify('P saved')

  // ---------- Q. 下書きのまま読み取り専用 ----------
  step('Q 下書きのまま readOnly')
  await clickNew(('note'))
  await page.keyboard.type('draft then readonly')
  await key('Tab')
  check('下書き', (await newRowState()) === 'draft', '')
  const lenQ = await rowsLen()
  await clickSel('[data-testid="readonly"]')
  await wait(300)
  t.info.readonlyOn = await ev(() => ({ newRow: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null, len: window.__e6.app.ordersRows().length, last: window.__e6.app.ordersRows().at(-1).note }))
  await shot('Q-readonly-on', { wait: 300 })
  await clickSel('[data-testid="readonly"]')
  await wait(300)
  t.info.readonlyOff = await ev(() => ({ newRow: document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row') ?? null, len: window.__e6.app.ordersRows().length, text: document.querySelector('.ssg-body-row--new [data-ssg-col-key="note"]')?.innerText }))
  t.info.readonlyLenBefore = lenQ
  await verify('Q')

  // ---------- R. キーボードで入力行へ ----------
  step('R Ctrl+End・↓ で入力行へ')
  await clickCell('orders', 'o-1', 'note')
  await key('Control+End')
  t.info.ctrlEnd = await ev(() => ({ a: window.__e6.grids.orders.getActiveCell(), len: window.__e6.app.ordersRows().length }))
  await key('ArrowDown')
  t.info.ctrlEndDown = await ev(() => window.__e6.grids.orders.getActiveCell())
  await key('ArrowDown')
  t.info.ctrlEndDown2 = await ev(() => window.__e6.grids.orders.getActiveCell())
  await key('Control+ArrowUp')
  t.info.ctrlUpFromNew = await ev(() => window.__e6.grids.orders.getActiveCell())

  await t.finish({ info: t.info })
})().catch((e) => {
  console.error('SCRIPT ERROR', e)
  process.exit(1)
})
